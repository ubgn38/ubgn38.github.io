/* 시작점: 데이터 불러오기 → 화면 그리기 → 이벤트 연결 */
(function (root) {
  'use strict';
  // 다른 사이트의 iframe 안에서 열리면 그리지 않는다 (클릭재킹 방지).
  // meta 태그 CSP 로는 frame-ancestors 를 걸 수 없어서 스크립트로 막는다.
  if (root.top !== root.self) {
    document.body.textContent = '이 페이지는 다른 사이트 안에서 열 수 없어요.';
    return;
  }

  const F = root.Fridge;
  const U = F.utils;

  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const $ = (id) => document.getElementById(id);

  let state = F.model.emptyState();
  const ui = { zone: 'A', sort: 'shelf', query: '' };
  let lastDay = U.todayISO();
  let toastTimer = null;

  function now() {
    return new Date();
  }

  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  function renderAll() {
    const n = now();
    const today = U.todayISO(n);
    const zone = F.zones.findZone(ui.zone);

    $('today-label').textContent = 'WAREHOUSE WH-01 · ' + today.replace(/-/g, '.') + ' (' + DOW[n.getDay()] + ')';
    $('zone-eyebrow').textContent = 'ZONE ' + zone.id + ' · ' + zone.temp;
    $('zone-title').textContent = zone.name + ' 랙';

    for (const b of document.querySelectorAll('[data-sort]')) {
      b.setAttribute('aria-pressed', b.dataset.sort === ui.sort ? 'true' : 'false');
    }

    const handlers = {
      onSelectZone(id) { ui.zone = id; renderAll(); },
      onOpenItem(id) { outbound.open(id); },
      onEmptySlot(zoneId, shelfNo) { inbound.open({ zone: zoneId, shelf: shelfNo }); }
    };

    F.renderSummary($('summary'), F.model.summarize(state, today));
    F.renderZones($('zone-list'), state, ui, handlers);
    const shown = F.renderRacks($('racks'), state, ui, today, handlers);
    F.renderAlerts($('alert-list'), state, today, handlers);
    F.renderLog($('log-list'), state, n, 8);

    const note = $('search-note');
    if (U.normalize(ui.query)) {
      note.hidden = false;
      note.textContent = '"' + U.cleanText(ui.query, 30) + '" 검색 결과 ' + shown + '개 · 모든 구역';
    } else {
      note.hidden = true;
    }
  }

  function commit(next, message) {
    state = next;
    const ok = F.store.save(state);
    renderAll();
    toast(ok ? message : message + ' (주의: 브라우저에 저장하지 못했어요)');
  }

  const ctx = {
    getState: () => state,
    commit,
    now,
    currentZone: () => ui.zone
  };

  const inbound = F.initInbound(ctx);
  const outbound = F.initOutbound(ctx);
  const settings = F.initSettings(ctx);

  // 버튼 연결
  for (const b of document.querySelectorAll('[data-action]')) {
    b.addEventListener('click', () => {
      const a = b.dataset.action;
      if (a === 'inbound') inbound.open();
      else if (a === 'outbound') outbound.open();
      else if (a === 'settings') settings.open();
    });
  }
  for (const b of document.querySelectorAll('[data-sort]')) {
    b.addEventListener('click', () => { ui.sort = b.dataset.sort; renderAll(); });
  }
  for (const b of document.querySelectorAll('dialog [data-close]')) {
    b.addEventListener('click', () => b.closest('dialog').close());
  }
  $('search').addEventListener('input', (e) => {
    ui.query = e.target.value.slice(0, 30);
    renderAll();
  });

  // 데이터 불러오기
  const loaded = F.store.load();
  if (loaded.firstRun) {
    state = F.buildSample(now());
    F.store.save(state);
  } else {
    state = loaded.state;
  }
  renderAll();

  if (!loaded.storageOk) toast('이 브라우저에서는 저장이 막혀 있어요. 새로고침하면 내용이 사라져요.');
  else if (loaded.recovered) toast('저장된 데이터가 손상돼 비우고 시작했어요. 원본은 따로 보관했어요.');
  else if (loaded.dropped) toast('읽을 수 없는 항목 ' + loaded.dropped + '개를 건너뛰었어요.');

  // 날짜가 바뀌면 D-day 다시 계산
  setInterval(() => {
    const d = U.todayISO();
    if (d !== lastDay) {
      lastDay = d;
      renderAll();
    }
  }, 60000);

  // 다른 탭에서 바꾼 내용 반영
  root.addEventListener('storage', (e) => {
    if (e.key !== F.store.KEY) return;
    const r = F.store.load();
    if (!r.firstRun && !r.recovered) {
      state = r.state;
      renderAll();
    }
  });
})(window);
