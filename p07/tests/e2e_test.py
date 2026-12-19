"""브라우저 동작 테스트 (Playwright).
실행: python3 tests/e2e_test.py   (프로젝트 폴더에서, 임시 웹 서버를 직접 띄움)
"""
import functools
import http.server
import json
import pathlib
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(tempfile.gettempdir()) / "fridge-shots"
OUT.mkdir(exist_ok=True)
results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + (" — " + str(detail) if detail and not cond else ""))


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    handler.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def attach_watchers(page, errors, csp):
    # 외부 웹폰트는 오프라인일 수 있으므로 일부러 막고, 그 실패(net::)는 오류로 세지 않는다.
    page.route("https://fonts.googleapis.com/**", lambda r: r.abort())
    page.route("https://fonts.gstatic.com/**", lambda r: r.abort())

    def on_console(m):
        if m.type != "error":
            return
        if "Content Security Policy" in m.text:
            csp.append(m.text)
        elif "net::ERR_" not in m.text:
            errors.append(m.text)

    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", on_console)


def run():
    srv = serve()
    base = f"http://127.0.0.1:{srv.server_port}/index.html"
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

        # ---------- 데스크톱 ----------
        ctx = browser.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR")
        page = ctx.new_page()
        errors, csp = [], []
        attach_watchers(page, errors, csp)
        page.on("dialog", lambda d: d.accept())
        page.goto(base)
        page.wait_for_selector(".bin")

        check("첫 실행 시 예시 데이터 표시", page.locator(".stat-value").first.inner_text() == "20")
        check("냉장실 선반 3개", page.locator(".rack").count() == 3)
        check("알림 목록에 기한 지남 첫 줄", "만료" in page.locator(".alert-item").first.inner_text())
        page.screenshot(path=str(OUT / "desktop.png"), full_page=True)

        # 구역 전환
        page.click('[data-zone="B"]')
        check("냉동실로 전환", page.locator("#zone-title").inner_text() == "냉동실 랙" and page.locator(".rack").count() == 2)
        page.click('[data-zone="A"]')

        # 정렬
        page.click('[data-sort="expire"]')
        first = page.locator(".bin .bin-name").first.inner_text()
        check("유통기한순 첫 품목 = 두유", first == "두유", first)
        page.click('[data-sort="category"]')
        check("종류별 묶음", page.locator(".rack").count() >= 4)
        page.click('[data-sort="shelf"]')

        # 검색 (모든 구역)
        page.fill("#search", "만두")
        check("검색: 냉동실 품목도 찾음", page.locator(".bin .bin-name").all_inner_texts() == ["냉동만두"])
        page.fill("#search", "없는품목")
        check("검색: 결과 없음 안내", page.locator(".empty-state").count() == 1)
        page.fill("#search", "")

        # 입고 + XSS 시도
        xss = '<img src=x onerror="window.__pwned=1">'
        page.locator(".topbar [data-action=inbound]").click()
        check("입고 창 열림", page.locator("#dlg-inbound").is_visible())
        page.fill("#in-name", xss)
        page.fill("#in-qty", "2")
        page.select_option("#in-zone", "A")
        page.select_option("#in-shelf", "3")
        page.fill("#in-expire", "2026-12-31")
        page.click("#form-inbound button[type=submit]")
        page.wait_for_timeout(200)
        check("입고 창 닫힘", not page.locator("#dlg-inbound").is_visible())
        names = page.locator(".bin .bin-name").all_inner_texts()
        check("XSS 문자열이 글자로만 표시", xss[:30] in names, names)
        check("XSS 스크립트 실행 안 됨", page.evaluate("window.__pwned") is None)
        check("img 태그 생성 안 됨", page.locator(".bin img").count() == 0)
        check("A-3 선반 4칸 사용", "4 / 6칸" in page.locator(".rack").nth(2).inner_text())
        check("기록 맨 위에 IN", page.locator(".log-type").first.inner_text() == "IN")

        # 입고 검증 오류
        page.locator(".topbar [data-action=inbound]").click()
        page.fill("#in-name", "")
        page.click("#form-inbound button[type=submit]")
        check("이름 비우면 오류 표시", "이름" in page.locator("#in-error").inner_text())
        page.fill("#in-name", "테스트")
        page.fill("#in-qty", "0")
        page.click("#form-inbound button[type=submit]")
        check("수량 0이면 오류 표시", "수량" in page.locator("#in-error").inner_text())
        page.locator("#dlg-inbound [data-close]").click()

        # 빈 칸 버튼 → 위치 미리 선택
        page.locator(".rack").nth(0).locator(".bin-empty").click()
        check("빈 칸 버튼: A-1 선택됨", page.locator("#in-shelf").input_value() == "1")
        page.locator("#dlg-inbound [data-close]").click()

        # 출고: 상자 클릭 → 일부
        page.locator(".bin", has_text="계란").click()
        check("출고 창에 계란 선택", "계란" in page.locator("#out-item option:checked").inner_text())
        page.fill("#out-qty", "3")
        page.click("#form-outbound button[type=submit]")
        page.wait_for_timeout(200)
        check("계란 8→5", "수량 5구" in page.locator(".bin", has_text="계란").inner_text())

        # 출고: 너무 많이
        page.locator(".bin", has_text="계란").click()
        page.fill("#out-qty", "99")
        page.click("#form-outbound button[type=submit]")
        check("수량 초과 오류", "1~5" in page.locator("#out-error").inner_text())
        # 전부 꺼내기
        page.click("#out-all")
        page.wait_for_timeout(200)
        check("전부 꺼내면 칸 비움", page.locator(".bin", has_text="계란").count() == 0)
        check("기록 맨 위에 OUT", page.locator(".log-type").first.inner_text() == "OUT")

        # 새로고침 후 유지
        page.reload()
        page.wait_for_selector(".bin")
        check("새로고침 후 유지", page.locator(".bin", has_text="계란").count() == 0 and page.locator(".stat-value").first.inner_text() == "20")

        # 손상된 저장값
        page.evaluate("localStorage.setItem('myFridge.v1', '{not json')")
        page.reload()
        page.wait_for_timeout(300)
        check("손상 시 빈 상태로 시작", page.locator(".stat-value").first.inner_text() == "0")
        check("손상 안내 토스트", "손상" in page.locator("#toast").inner_text())

        # 악성 백업 불러오기
        bad = {
            "app": "my-fridge",
            "items": [
                {"id": "aa1", "name": "<svg onload=alert(1)>", "qty": 1, "unit": "개", "zone": "A", "shelf": 1, "slot": 1,
                 "category": "기타", "expire": "2026-12-25", "inAt": "2026-12-19T10:00"},
                {"id": "javascript:alert(1)", "name": "x", "qty": 1, "zone": "A", "shelf": 1, "slot": 2,
                 "expire": "2026-12-25", "inAt": "2026-12-19T10:00"},
                {"id": "aa3", "name": "y", "qty": -5, "zone": "A", "shelf": 1, "slot": 3,
                 "expire": "2026-12-25", "inAt": "2026-12-19T10:00"},
            ],
            "logs": [],
        }
        bad_path = OUT / "bad.json"
        bad_path.write_text(json.dumps(bad), encoding="utf-8")
        page.click("[data-action=settings]")
        page.set_input_files("#file-import", str(bad_path))
        page.wait_for_timeout(400)
        check("악성 백업: 정상 항목 1개만", page.locator(".stat-value").first.inner_text() == "1")
        check("악성 백업: 글자로만 표시", page.locator(".bin-name").first.inner_text() == "<svg onload=alert(1)>")
        check("악성 백업: svg 생성 안 됨", page.locator(".bin svg").count() == 0)

        check("콘솔 오류 없음", not errors, errors)
        check("CSP 위반 없음 (웹 서버)", not csp, csp)
        ctx.close()

        # ---------- 모바일 ----------
        mctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR", is_mobile=True, has_touch=True)
        m = mctx.new_page()
        m.goto(base)
        m.wait_for_selector(".bin")
        check("모바일: 하단 입고·출고 바 표시", m.locator(".mobile-bar").is_visible())
        check("모바일: 헤더 버튼 숨김", not m.locator(".topbar [data-action=inbound]").is_visible())
        overflow = m.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check("모바일: 가로 넘침 없음", overflow <= 0, overflow)
        m.screenshot(path=str(OUT / "mobile.png"))
        m.locator(".mobile-bar [data-action=inbound]").click()
        check("모바일: 입고 창 열림", m.locator("#dlg-inbound").is_visible())
        m.screenshot(path=str(OUT / "mobile-dialog.png"))
        mctx.close()

        # ---------- iframe 안에서 열기 (클릭재킹) ----------
        ictx = browser.new_context()
        ip = ictx.new_page()
        ip.set_content(f'<iframe id="f" src="{base}" width="800" height="600"></iframe>')
        ip.wait_for_timeout(1000)
        frame = ip.frame_locator("#f")
        check("iframe 안에서는 화면을 그리지 않음", frame.locator(".bin").count() == 0 and "열 수 없어요" in frame.locator("body").inner_text())
        ictx.close()

        # ---------- file:// 로 직접 열기 ----------
        fctx = browser.new_context(viewport={"width": 1280, "height": 900})
        f = fctx.new_page()
        ferr, fcsp = [], []
        attach_watchers(f, ferr, fcsp)
        f.goto((ROOT / "index.html").as_uri())
        f.wait_for_timeout(800)
        check("file:// 에서도 동작", f.locator(".bin").count() > 0, ferr + fcsp)
        fctx.close()

        browser.close()
    srv.shutdown()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} / {len(results)} 통과")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(run())
