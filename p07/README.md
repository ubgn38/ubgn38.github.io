# 나만의 냉장창고 (my-fridge)

냉장고를 작은 창고처럼 관리하는 웹페이지예요. 품목마다 위치 코드(예: `A-2-02`)가 붙고, 유통기한이 가까운 것부터 먼저 꺼내도록(선입선출) 알려 줘요.

- 순수 HTML / CSS / JavaScript. 라이브러리 없음, 빌드 없음
- 데이터는 이 브라우저의 localStorage 에만 저장 (서버 없음)
- 데스크톱·모바일 반응형

## 실행

- **바로 열기**: `index.html` 을 더블클릭
- **로컬 서버**: `python -m http.server 8000` 실행 후 http://localhost:8000
- **GitHub Pages**: 폴더 전체를 저장소에 올리고 Settings → Pages 에서 브랜치 지정

처음 열면 예시 품목 20개가 들어 있어요. 설정(톱니바퀴) → "전체 비우기"로 지우고 시작하면 돼요.

## 기능

| 기능 | 설명 |
|---|---|
| 요약 카드 | 총 보관 품목, 유통기한 임박(3일 이내), 기한 지남, 최근 7일 입고 |
| 보관 구역 | A 냉장실 · B 냉동실 · C 야채칸 · D 도어 포켓 |
| 랙 보기 | 선반별 / 유통기한순 / 종류별 정렬 |
| 입고 | 이름·수량·단위·유통기한·종류·위치 입력, 빈 칸 자동 배정. 선반의 "+ 빈 칸"을 누르면 그 선반이 미리 골라져요 |
| 출고 | 품목 상자나 알림을 눌러 수량만큼 꺼내기, "전부 꺼내기"면 칸이 비어요 |
| 먼저 꺼낼 것 | 기한 지남·임박 품목을 급한 순으로 최대 8개 |
| 입출고 기록 | 최근 8건 표시 (최대 300건 보관) |
| 검색 | 이름·종류로 모든 구역에서 찾기 |
| 백업 | JSON 파일로 받기·불러오기, 예시 데이터, 전체 비우기 |

D-day 라벨 색: 파랑 = 여유, 주황 = 3일 이내(D-DAY 포함), 검정 = 기한 지남.

## 파일 구조

```
my-fridge/
├── index.html              단일 페이지 (대화상자 3개 포함)
├── css/
│   ├── base.css            색상 변수, 폰트, 초기화
│   ├── layout.css          헤더, 3단 레이아웃, 태블릿·모바일 전환
│   └── components.css      카드, 구역 버튼, 랙·상자, 배지, 대화상자
├── js/
│   ├── utils.js            안전한 DOM 생성(el), 날짜 처리, 문자열 정리
│   ├── zones.js            구역·선반·종류 정의  ← 냉장고 구조는 여기서 수정
│   ├── model.js            검증, 위치 코드, D-day, 입고·출고 계산 (DOM 없음)
│   ├── store.js            localStorage 읽기·쓰기, 백업 내보내기·불러오기
│   ├── render/             summary · rack · alerts · log 그리기
│   ├── actions/            inbound(입고) · outbound(출고) · settings(설정·백업)
│   └── app.js              시작점: 불러오기 → 그리기 → 이벤트 연결
├── data/sample.js          처음 실행 시 예시 품목 (오늘 날짜 기준으로 계산)
├── assets/icons/fridge.svg 로고·파비콘
└── tests/
    ├── model.test.js       단위 테스트 (Node)
    └── e2e_test.py         브라우저 테스트 (Playwright)
```

스크립트는 ES 모듈 대신 일반 `<script>` 로 순서대로 읽고, 모두 `window.Fridge` 아래에 모여요. 그래서 서버 없이 `file://` 로 열어도 동작해요. 같은 이유로 예시 데이터도 `sample.json` 이 아닌 `sample.js` 예요.

## 냉장고 구조 바꾸기

`js/zones.js` 의 `ZONES` 만 고치면 화면과 입고 선택지가 같이 바뀌어요.

```js
{ id: 'A', name: '냉장실', temp: '2–4°C', unitName: '선반',
  shelves: [ { no: 1, name: '상단 선반', note: '유제품 · 음료', slots: 6 }, ... ] }
```

- `id` 는 대문자 한 글자 (위치 코드 앞자리)
- 칸 수(`slots`)를 줄이면, 저장된 품목 중 없는 칸에 있던 것은 다음에 열 때 건너뛰어요. 줄이기 전에 백업을 받아 두세요.
- 임박 기준 일수는 `js/model.js` 의 `WARN_DAYS` (기본 3)

## 데이터 형식

localStorage 키 `myFridge.v1`, 백업 파일도 같은 구조에 `app: "my-fridge"` 가 붙어요.

```json
{
  "version": 1,
  "items": [
    { "id": "3f9c0a1b2c3d4e5f", "name": "계란", "qty": 8, "unit": "구",
      "zone": "A", "shelf": 2, "slot": 2, "category": "반찬",
      "expire": "2026-12-22", "inAt": "2026-12-15T10:20" }
  ],
  "logs": [
    { "id": "a1b2c3d4e5f60718", "type": "OUT", "name": "계란", "qty": 2, "unit": "구",
      "code": "A-2-02", "at": "2026-12-19T08:10" }
  ]
}
```

| 항목 | 제한 |
|---|---|
| 이름 | 1~30자 |
| 단위 | 최대 6자 (비우면 "개") |
| 수량 | 1~999 정수 |
| 품목 수 | 최대 500개 (칸 수가 더 적으면 칸 수까지) |
| 기록 | 최근 300건 |
| 날짜 | `YYYY-MM-DD`, 2000~2100년, 실제 있는 날짜만 |

## 테스트

```bash
node --test tests/model.test.js      # 단위 테스트 14개
pip install playwright && playwright install chromium
python3 tests/e2e_test.py            # 브라우저 테스트 37개 (임시 서버 자동 실행)
```

브라우저 테스트가 확인하는 것: 첫 실행, 구역 전환, 정렬 3종, 검색, 입고·출고와 오류 메시지, 새로고침 후 유지, 손상된 저장값 복구, 악성 백업 파일, XSS, 모바일 레이아웃(가로 넘침 없음), iframe 차단, `file://` 실행, 콘솔 오류·CSP 위반 없음.

## 보안

| 위험 | 대응 |
|---|---|
| XSS (품목 이름에 HTML) | 화면 출력은 모두 `textContent`. `innerHTML`·`eval`·인라인 이벤트 없음. `el()` 도우미는 `on*`·`style` 속성을 거부 |
| 스크립트 주입 | CSP: `script-src 'self'`, `default-src 'none'`, `connect-src 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'` |
| 조작된 저장값·백업 파일 | 1MB 제한, 형식·범위 검사 후 틀린 항목은 버림. id·날짜·구역·칸 모두 허용 목록으로 검사. 같은 칸·같은 id 중복 제거. 제어 문자와 방향 바꾸기 문자 제거 |
| 저장값 손상 | 읽지 못하면 빈 상태로 시작하고 원본은 `myFridge.v1.corrupt` 에 보관 |
| 클릭재킹 | 다른 사이트의 iframe 안에서는 화면을 그리지 않음 (meta CSP로는 `frame-ancestors` 를 걸 수 없어서 스크립트로 처리) |
| 실수로 지우기 | 전체 비우기·예시 채우기·백업 불러오기는 확인 창을 거침 |
| 외부 전송 | 데이터를 어디에도 보내지 않음. 외부 요청은 Google Fonts 뿐 |

알아 둘 점:
- **Google Fonts**: 글꼴을 받을 때 접속 IP가 Google에 전달돼요. 피하려면 글꼴 파일을 `assets/fonts/` 에 두고 `@font-face` 로 바꾼 뒤 CSP의 `fonts.googleapis.com`·`fonts.gstatic.com` 을 지우세요. 글꼴을 못 받아도 시스템 글꼴로 정상 표시돼요.
- **localStorage 는 암호화되지 않아요.** 같은 브라우저를 쓰는 사람은 내용을 볼 수 있어요. 냉장고 목록 정도라 문제는 없지만 민감한 내용은 적지 마세요.
- 서버에 올릴 때 HTTP 헤더를 설정할 수 있다면 `Content-Security-Policy: frame-ancestors 'none'` 과 `X-Content-Type-Options: nosniff` 를 추가하면 더 좋아요 (GitHub Pages 는 헤더 설정 불가).

## 다음에 할 수 있는 것

- 디자인 시안에 있던 상단 메뉴(입출고 기록 전체 보기, 장보기 목록)
- 품목 수정 (이름·유통기한·위치 이동)
- 여러 기기 동기화: `js/store.js` 의 `load`/`save` 만 서버 API 호출로 교체
