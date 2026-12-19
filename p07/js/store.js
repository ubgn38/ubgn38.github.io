/* 저장소: localStorage 읽기·쓰기, 백업 파일 만들기·불러오기 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const M = F.model;

  const KEY = 'myFridge.v1';
  const MAX_BYTES = 1000000; // 1MB 넘는 값은 읽지 않는다

  function storage() {
    try {
      return root.localStorage || null;
    } catch (e) {
      return null; // 사생활 보호 모드 등에서 접근 자체가 막힌 경우
    }
  }

  /**
   * 결과: { state, firstRun, storageOk, recovered, dropped }
   * - firstRun: 저장된 값이 없음
   * - recovered: 값이 깨져 있어 비우고 시작함 (원본은 KEY.corrupt 에 보관)
   */
  function load() {
    const ls = storage();
    if (!ls) return { state: M.emptyState(), firstRun: true, storageOk: false, dropped: 0 };
    let text = null;
    try {
      text = ls.getItem(KEY);
    } catch (e) {
      return { state: M.emptyState(), firstRun: true, storageOk: false, dropped: 0 };
    }
    if (text == null) return { state: M.emptyState(), firstRun: true, storageOk: true, dropped: 0 };

    let parsed = null;
    if (text.length <= MAX_BYTES) {
      try {
        parsed = M.sanitizeState(JSON.parse(text));
      } catch (e) {
        parsed = null;
      }
    }
    if (!parsed) {
      try {
        ls.setItem(KEY + '.corrupt', text.slice(0, MAX_BYTES));
      } catch (e) { /* 보관 실패는 무시 */ }
      return { state: M.emptyState(), firstRun: false, storageOk: true, recovered: true, dropped: 0 };
    }
    return { state: parsed.state, firstRun: false, storageOk: true, dropped: parsed.dropped };
  }

  /** 성공하면 true. 용량 초과·접근 차단이면 false */
  function save(state) {
    const ls = storage();
    if (!ls) return false;
    try {
      ls.setItem(KEY, JSON.stringify({ version: 1, items: state.items, logs: state.logs }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportText(state, now) {
    return JSON.stringify({
      app: 'my-fridge',
      version: 1,
      exportedAt: F.utils.nowLocalISO(now),
      items: state.items,
      logs: state.logs
    }, null, 2);
  }

  /** 백업 불러오기. 성공: { state, dropped }, 실패: { error } */
  function importText(text) {
    if (typeof text !== 'string' || text.length === 0) return { error: '빈 파일이에요.' };
    if (text.length > MAX_BYTES) return { error: '파일이 너무 커요 (1MB 이하만 가능).' };
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      return { error: 'JSON 형식이 아니에요.' };
    }
    if (!raw || raw.app !== 'my-fridge' || !Array.isArray(raw.items)) {
      return { error: '이 앱에서 만든 백업 파일이 아니에요.' };
    }
    const res = M.sanitizeState(raw);
    if (!res) return { error: '백업 파일 내용을 읽을 수 없어요.' };
    return res;
  }

  F.store = { KEY, MAX_BYTES, load, save, exportText, importText };
})(typeof window !== 'undefined' ? window : globalThis);
