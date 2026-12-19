/* 데이터 규칙: 품목 검증, 위치 코드, D-day, 입고·출고 계산. DOM 을 쓰지 않는다. */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const U = F.utils;
  const Z = F.zones;

  const LIMITS = { name: 30, unit: 6, qtyMax: 999, items: 500, logs: 300 };
  const WARN_DAYS = 3;
  const ID_RE = /^[a-z0-9]{1,24}$/;

  function daysLeft(expire, today) {
    return U.diffDays(today, expire);
  }

  /** 'ok' | 'warn' | 'out' */
  function statusOf(days) {
    if (days == null) return 'ok';
    if (days < 0) return 'out';
    if (days <= WARN_DAYS) return 'warn';
    return 'ok';
  }

  function ddayLabel(days) {
    if (days == null) return '?';
    if (days < 0) return '만료';
    if (days === 0) return 'D-DAY';
    return 'D-' + days;
  }

  function slotCode(item) {
    return item.zone + '-' + item.shelf + '-' + U.pad2(item.slot);
  }

  function isInt(n, min, max) {
    return Number.isInteger(n) && n >= min && n <= max;
  }

  /** 저장소·백업에서 읽은 값을 검사해 깨끗한 품목으로. 틀리면 null */
  function validateItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : null;
    const name = U.cleanText(raw.name, LIMITS.name);
    const unit = U.cleanText(raw.unit, LIMITS.unit) || '개';
    const qty = Number(raw.qty);
    const zone = typeof raw.zone === 'string' ? raw.zone : '';
    const shelf = Number(raw.shelf);
    const slot = Number(raw.slot);
    const shelfDef = Z.findShelf(zone, shelf);
    const category = F.CATEGORIES.includes(raw.category) ? raw.category : '기타';
    const expire = U.parseISODate(raw.expire) ? raw.expire : null;
    const inAt = U.parseLocalDateTime(raw.inAt) ? raw.inAt : null;

    if (!id || !name || !isInt(qty, 1, LIMITS.qtyMax) || !shelfDef) return null;
    if (!isInt(slot, 1, shelfDef.slots) || !expire || !inAt) return null;
    return { id, name, qty, unit, zone, shelf, slot, category, expire, inAt };
  }

  function validateLog(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : null;
    const type = raw.type === 'IN' || raw.type === 'OUT' ? raw.type : null;
    const name = U.cleanText(raw.name, LIMITS.name);
    const unit = U.cleanText(raw.unit, LIMITS.unit);
    const qty = Number(raw.qty);
    const code = typeof raw.code === 'string' && /^[A-Z]-\d{1,2}-\d{2}$/.test(raw.code) ? raw.code : null;
    const at = U.parseLocalDateTime(raw.at) ? raw.at : null;
    if (!id || !type || !name || !isInt(qty, 1, LIMITS.qtyMax) || !code || !at) return null;
    return { id, type, name, qty, unit, code, at };
  }

  /** 상태 전체 검사: 틀린 항목은 버리고, 같은 칸·같은 id 중복은 앞의 것만 남김 */
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    let dropped = 0;
    const items = [];
    const usedIds = new Set();
    const usedSlots = new Set();
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    for (const r of rawItems.slice(0, LIMITS.items)) {
      const it = validateItem(r);
      const code = it && slotCode(it);
      if (!it || usedIds.has(it.id) || usedSlots.has(code)) {
        dropped++;
        continue;
      }
      usedIds.add(it.id);
      usedSlots.add(code);
      items.push(it);
    }
    dropped += Math.max(0, rawItems.length - LIMITS.items);

    const logs = [];
    const rawLogs = Array.isArray(raw.logs) ? raw.logs : [];
    for (const r of rawLogs.slice(0, LIMITS.logs)) {
      const lg = validateLog(r);
      if (lg) logs.push(lg);
      else dropped++;
    }
    return { state: { version: 1, items, logs }, dropped };
  }

  function emptyState() {
    return { version: 1, items: [], logs: [] };
  }

  function freeSlots(items, zone, shelfNo) {
    const def = Z.findShelf(zone, shelfNo);
    if (!def) return [];
    const used = new Set(items.filter((i) => i.zone === zone && i.shelf === shelfNo).map((i) => i.slot));
    const free = [];
    for (let s = 1; s <= def.slots; s++) if (!used.has(s)) free.push(s);
    return free;
  }

  function makeLog(type, item, qty, now) {
    return {
      id: U.randomId(),
      type,
      name: item.name,
      qty,
      unit: item.unit,
      code: slotCode(item),
      at: U.nowLocalISO(now)
    };
  }

  function pushLog(logs, entry) {
    return [entry].concat(logs).slice(0, LIMITS.logs);
  }

  /**
   * 입고. input: { name, qty, unit, expire, category, zone, shelf, slot? }
   * 성공: { state, item }, 실패: { error, field }
   */
  function applyInbound(state, input, now) {
    const name = U.cleanText(input.name, LIMITS.name);
    if (!name) return { error: '품목 이름을 입력해 주세요.', field: 'name' };
    const qty = Number(input.qty);
    if (!isInt(qty, 1, LIMITS.qtyMax)) return { error: '수량은 1~999 사이의 정수로 입력해 주세요.', field: 'qty' };
    if (!U.parseISODate(input.expire)) return { error: '유통기한 날짜를 확인해 주세요.', field: 'expire' };
    const shelfNo = Number(input.shelf);
    if (!Z.findShelf(input.zone, shelfNo)) return { error: '보관 위치를 골라 주세요.', field: 'shelf' };
    if (state.items.length >= LIMITS.items) return { error: '품목은 최대 ' + LIMITS.items + '개까지 보관할 수 있어요.', field: 'name' };

    const free = freeSlots(state.items, input.zone, shelfNo);
    if (!free.length) return { error: '이 선반은 꽉 찼어요. 다른 칸을 골라 주세요.', field: 'shelf' };
    const wanted = Number(input.slot);
    const slot = free.includes(wanted) ? wanted : free[0];

    const item = {
      id: U.randomId(),
      name,
      qty,
      unit: U.cleanText(input.unit, LIMITS.unit) || '개',
      zone: input.zone,
      shelf: shelfNo,
      slot,
      category: F.CATEGORIES.includes(input.category) ? input.category : '기타',
      expire: input.expire,
      inAt: U.nowLocalISO(now)
    };
    return {
      state: { version: 1, items: state.items.concat(item), logs: pushLog(state.logs, makeLog('IN', item, qty, now)) },
      item
    };
  }

  /** 출고. 수량이 0이 되면 칸을 비운다. 성공: { state, item, remaining }, 실패: { error } */
  function applyOutbound(state, id, qtyInput, now) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return { error: '꺼낼 품목을 골라 주세요.', field: 'item' };
    const qty = Number(qtyInput);
    if (!isInt(qty, 1, item.qty)) return { error: '꺼낼 수량은 1~' + item.qty + ' 사이로 입력해 주세요.', field: 'qty' };
    const remaining = item.qty - qty;
    const items = remaining > 0
      ? state.items.map((i) => (i.id === id ? Object.assign({}, i, { qty: remaining }) : i))
      : state.items.filter((i) => i.id !== id);
    return {
      state: { version: 1, items, logs: pushLog(state.logs, makeLog('OUT', item, qty, now)) },
      item,
      remaining
    };
  }

  function summarize(state, today) {
    let warn = 0;
    let out = 0;
    for (const it of state.items) {
      const st = statusOf(daysLeft(it.expire, today));
      if (st === 'warn') warn++;
      else if (st === 'out') out++;
    }
    const weekAgo = U.addDays(today, -6);
    const inWeek = state.logs.filter((l) => l.type === 'IN' && l.at.slice(0, 10) >= weekAgo && l.at.slice(0, 10) <= today).length;
    return { total: state.items.length, warn, out, inWeek };
  }

  /** 기한 지남·임박 품목, 급한 순 */
  function alerts(items, today, limit) {
    return items
      .map((it) => ({ item: it, days: daysLeft(it.expire, today) }))
      .filter((x) => statusOf(x.days) !== 'ok')
      .sort((a, b) => a.days - b.days || a.item.name.localeCompare(b.item.name, 'ko'))
      .slice(0, limit || 8);
  }

  function byExpire(a, b) {
    return a.expire.localeCompare(b.expire) || a.inAt.localeCompare(b.inAt);
  }

  F.model = {
    LIMITS,
    WARN_DAYS,
    daysLeft,
    statusOf,
    ddayLabel,
    slotCode,
    validateItem,
    validateLog,
    sanitizeState,
    emptyState,
    freeSlots,
    applyInbound,
    applyOutbound,
    summarize,
    alerts,
    byExpire
  };
})(typeof window !== 'undefined' ? window : globalThis);
