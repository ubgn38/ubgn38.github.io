// 실행: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
globalThis.localStorage = (() => {
  let m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    clear: () => { m = new Map(); }
  };
})();
for (const f of ['js/utils.js', 'js/zones.js', 'js/model.js', 'data/sample.js', 'js/store.js']) {
  require(path.join(ROOT, f));
}
const F = globalThis.Fridge;
const U = F.utils;
const M = F.model;
const S = F.store;
const NOW = new Date(2026, 11, 19, 10, 30); // 2026-12-19 10:30

test('날짜 파싱: 없는 날짜·형식 오류는 거부', () => {
  assert.ok(U.parseISODate('2026-12-19'));
  assert.equal(U.parseISODate('2026-02-30'), null);
  assert.equal(U.parseISODate('2026-13-01'), null);
  assert.equal(U.parseISODate('2026-1-1'), null);
  assert.equal(U.parseISODate('<script>'), null);
  assert.equal(U.parseLocalDateTime('2026-12-19T24:00'), null);
  assert.ok(U.parseLocalDateTime('2026-12-19T23:59'));
});

test('D-day 계산과 상태', () => {
  assert.equal(M.daysLeft('2026-12-22', '2026-12-19'), 3);
  assert.equal(M.statusOf(3), 'warn');
  assert.equal(M.statusOf(4), 'ok');
  assert.equal(M.statusOf(0), 'warn');
  assert.equal(M.statusOf(-1), 'out');
  assert.equal(M.ddayLabel(0), 'D-DAY');
  assert.equal(M.ddayLabel(-2), '만료');
  assert.equal(M.ddayLabel(5), 'D-5');
  // 월·연 경계
  assert.equal(U.diffDays('2026-12-31', '2027-01-01'), 1);
  assert.equal(U.diffDays('2028-02-28', '2028-03-01'), 2);
});

test('기록 시각 표시', () => {
  assert.equal(U.formatWhen('2026-12-19T08:10', NOW), '오늘 08:10');
  assert.equal(U.formatWhen('2026-12-18T19:42', NOW), '어제 19:42');
  assert.equal(U.formatWhen('2026-12-17T18:30', NOW), '12.17 18:30');
  assert.equal(U.formatWhen('garbage', NOW), '');
});

test('입고: 빈 칸 자동 배정, 기록 추가', () => {
  let st = M.emptyState();
  const r = M.applyInbound(st, { name: '  우유  ', qty: 2, unit: '팩', expire: '2026-12-25', category: '유제품', zone: 'A', shelf: 1 }, NOW);
  assert.ok(!r.error);
  assert.equal(r.item.name, '우유');
  assert.equal(r.item.slot, 1);
  assert.equal(M.slotCode(r.item), 'A-1-01');
  assert.equal(r.state.logs[0].type, 'IN');
  assert.equal(r.state.logs[0].at, '2026-12-19T10:30');
  st = r.state;
  const r2 = M.applyInbound(st, { name: '요거트', qty: 1, unit: '개', expire: '2026-12-25', zone: 'A', shelf: 1 }, NOW);
  assert.equal(r2.item.slot, 2);
  assert.equal(r2.item.category, '기타');
});

test('입고: 잘못된 값 거부', () => {
  const st = M.emptyState();
  const base = { name: '우유', qty: 1, unit: '팩', expire: '2026-12-25', zone: 'A', shelf: 1 };
  assert.equal(M.applyInbound(st, { ...base, name: '   ' }, NOW).field, 'name');
  assert.equal(M.applyInbound(st, { ...base, qty: 0 }, NOW).field, 'qty');
  assert.equal(M.applyInbound(st, { ...base, qty: 1.5 }, NOW).field, 'qty');
  assert.equal(M.applyInbound(st, { ...base, qty: 1000 }, NOW).field, 'qty');
  assert.equal(M.applyInbound(st, { ...base, qty: NaN }, NOW).field, 'qty');
  assert.equal(M.applyInbound(st, { ...base, expire: '2026-02-31' }, NOW).field, 'expire');
  assert.equal(M.applyInbound(st, { ...base, zone: 'Z' }, NOW).field, 'shelf');
  assert.equal(M.applyInbound(st, { ...base, shelf: 9 }, NOW).field, 'shelf');
});

test('입고: 이름 길이 제한과 제어 문자 제거', () => {
  const r = M.applyInbound(M.emptyState(), { name: 'a\u0000b\u202Ec' + 'x'.repeat(100), qty: 1, expire: '2026-12-25', zone: 'A', shelf: 1 }, NOW);
  assert.equal(r.item.name.length, 30);
  assert.ok(r.item.name.startsWith('abc'));
});

test('입고: 선반이 꽉 차면 거부', () => {
  let st = M.emptyState();
  for (let i = 0; i < 4; i++) {
    st = M.applyInbound(st, { name: 'p' + i, qty: 1, expire: '2026-12-25', zone: 'D', shelf: 1 }, NOW).state;
  }
  const r = M.applyInbound(st, { name: 'p5', qty: 1, expire: '2026-12-25', zone: 'D', shelf: 1 }, NOW);
  assert.equal(r.field, 'shelf');
  assert.deepEqual(M.freeSlots(st.items, 'D', 1), []);
});

test('출고: 일부 차감, 전부 꺼내면 칸 비움', () => {
  let st = M.applyInbound(M.emptyState(), { name: '계란', qty: 8, unit: '구', expire: '2026-12-22', zone: 'A', shelf: 2 }, NOW).state;
  const id = st.items[0].id;
  let r = M.applyOutbound(st, id, 2, NOW);
  assert.equal(r.remaining, 6);
  assert.equal(r.state.items[0].qty, 6);
  assert.equal(r.state.logs[0].type, 'OUT');
  assert.equal(st.items[0].qty, 8, '원래 상태는 바뀌지 않아야 함');
  r = M.applyOutbound(r.state, id, 6, NOW);
  assert.equal(r.remaining, 0);
  assert.equal(r.state.items.length, 0);
  assert.deepEqual(M.freeSlots(r.state.items, 'A', 2), [1, 2, 3, 4, 5, 6]);
});

test('출고: 잘못된 수량·없는 품목 거부', () => {
  const st = M.applyInbound(M.emptyState(), { name: '두부', qty: 1, expire: '2026-12-22', zone: 'A', shelf: 2 }, NOW).state;
  const id = st.items[0].id;
  assert.ok(M.applyOutbound(st, id, 2, NOW).error);
  assert.ok(M.applyOutbound(st, id, 0, NOW).error);
  assert.ok(M.applyOutbound(st, id, -1, NOW).error);
  assert.ok(M.applyOutbound(st, 'nope', 1, NOW).error);
});

test('요약과 알림', () => {
  const st = F.buildSample(NOW);
  const s = M.summarize(st, '2026-12-19');
  assert.equal(s.total, 20);
  assert.equal(s.out, 1);           // 두유 (-1)
  assert.equal(s.warn, 4);          // 우유 D-2, 계란 D-3, 두부 D-2, 닭가슴살 D-1 (멸치 D-4·애호박 D-4는 여유)
  assert.equal(s.inWeek, 12);       // 0~6일 전 입고 12건
  const al = M.alerts(st.items, '2026-12-19', 8);
  assert.equal(al[0].item.name, '두유');
  assert.equal(al[1].item.name, '닭가슴살');
});

test('예시 데이터는 모두 검증 통과', () => {
  const st = F.buildSample(NOW);
  const res = M.sanitizeState(st);
  assert.equal(res.dropped, 0);
  assert.equal(res.state.items.length, 20);
});

test('sanitizeState: 위험·잘못된 항목 제거, 중복 칸 제거', () => {
  const good = { id: 'abc1', name: '우유', qty: 1, unit: '팩', zone: 'A', shelf: 1, slot: 1, category: '유제품', expire: '2026-12-25', inAt: '2026-12-19T10:00' };
  const res = M.sanitizeState({
    items: [
      good,
      { ...good, id: 'abc2' },                         // 같은 칸
      { ...good, id: 'abc1', slot: 2 },                // 같은 id
      { ...good, id: '<img src=x onerror=alert(1)>', slot: 3 },
      { ...good, id: 'abc3', slot: 99 },
      { ...good, id: 'abc4', slot: 4, qty: '1e9' },
      { ...good, id: 'abc5', slot: 5, zone: '__proto__' },
      { ...good, id: 'abc6', slot: 6, category: 'XSS', name: '<b>치즈</b>' },
      null, 42, 'x'
    ],
    logs: [{ id: 'l1', type: 'HACK', name: 'x', qty: 1, code: 'A-1-01', at: '2026-12-19T10:00' }]
  });
  assert.equal(res.state.items.length, 2);
  assert.equal(res.state.items[1].category, '기타');
  assert.equal(res.state.items[1].name, '<b>치즈</b>', '문자열은 그대로 두고 화면에서 textContent 로만 출력');
  assert.equal(res.state.logs.length, 0);
  assert.equal(M.sanitizeState(null), null);
  assert.equal(M.sanitizeState([]), null);
});

test('저장소: 저장·불러오기, 손상 복구', () => {
  localStorage.clear();
  assert.equal(S.load().firstRun, true);
  const st = F.buildSample(NOW);
  assert.equal(S.save(st), true);
  const r = S.load();
  assert.equal(r.state.items.length, 20);
  localStorage.setItem(S.KEY, '{broken');
  const r2 = S.load();
  assert.equal(r2.recovered, true);
  assert.equal(r2.state.items.length, 0);
  assert.equal(localStorage.getItem(S.KEY + '.corrupt'), '{broken');
});

test('백업: 내보내기 → 불러오기 왕복, 다른 파일 거부', () => {
  const st = F.buildSample(NOW);
  const text = S.exportText(st, NOW);
  const back = S.importText(text);
  assert.equal(back.state.items.length, 20);
  assert.ok(S.importText('').error);
  assert.ok(S.importText('not json').error);
  assert.ok(S.importText(JSON.stringify({ items: [] })).error);
  assert.ok(S.importText('x'.repeat(S.MAX_BYTES + 1)).error);
  const proto = S.importText('{"app":"my-fridge","items":[],"__proto__":{"polluted":1}}');
  assert.ok(!proto.error);
  assert.equal(({}).polluted, undefined);
});
