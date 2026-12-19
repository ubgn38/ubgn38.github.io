/* 공통 도구: 안전한 DOM 생성, 날짜 처리, 문자열 정리 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});

  const DAY_MS = 86400000;

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  /** 로컬 날짜를 YYYY-MM-DD 로 */
  function toISODate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function todayISO(now) {
    return toISODate(now || new Date());
  }

  /** 로컬 시각을 YYYY-MM-DDTHH:mm 로 */
  function nowLocalISO(now) {
    const d = now || new Date();
    return toISODate(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /** YYYY-MM-DD 를 로컬 자정 Date 로. 형식이 틀리거나 없는 날짜(2월 30일 등)면 null */
  function parseISODate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split('-').map(Number);
    if (y < 2000 || y > 2100) return null;
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
    return date;
  }

  /** YYYY-MM-DDTHH:mm 형식 검사 후 Date. 틀리면 null */
  function parseLocalDateTime(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return null;
    const date = parseISODate(s.slice(0, 10));
    if (!date) return null;
    const h = Number(s.slice(11, 13));
    const mi = Number(s.slice(14, 16));
    if (h > 23 || mi > 59) return null;
    date.setHours(h, mi, 0, 0);
    return date;
  }

  function addDays(iso, n) {
    const d = parseISODate(iso);
    if (!d) return null;
    d.setDate(d.getDate() + n);
    return toISODate(d);
  }

  /** 두 날짜(YYYY-MM-DD) 사이의 날 수. 서머타임이 있어도 반올림으로 정확 */
  function diffDays(fromISO, toISO) {
    const a = parseISODate(fromISO);
    const b = parseISODate(toISO);
    if (!a || !b) return null;
    return Math.round((b - a) / DAY_MS);
  }

  /** 'MM.DD' */
  function formatMD(iso) {
    const d = parseISODate(iso);
    return d ? pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) : '--.--';
  }

  /** 기록 시각을 '오늘 10:24', '어제 19:42', '12.17 18:30' 처럼 */
  function formatWhen(localDT, now) {
    const d = parseLocalDateTime(localDT);
    if (!d) return '';
    const time = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    const gap = diffDays(toISODate(d), todayISO(now));
    if (gap === 0) return '오늘 ' + time;
    if (gap === 1) return '어제 ' + time;
    return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + time;
  }

  /** 제어 문자 제거, 앞뒤 공백 제거, 길이 제한 */
  function cleanText(value, max) {
    if (typeof value !== 'string') return '';
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, max);
  }

  /** 검색용: 공백 제거 + 소문자 */
  function normalize(s) {
    return String(s || '').replace(/\s+/g, '').toLowerCase();
  }

  function randomId() {
    const bytes = new Uint8Array(8);
    const c = root.crypto;
    if (c && c.getRandomValues) {
      c.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 안전한 요소 생성. 글자는 항상 textContent 로 넣고 innerHTML 은 쓰지 않는다.
   * opts: { className, text, attrs: {이름: 값}, on: {이벤트: 함수} }
   */
  function el(tag, opts, children) {
    const node = document.createElement(tag);
    if (opts) {
      if (opts.className) node.className = opts.className;
      if (opts.text != null) node.textContent = String(opts.text);
      if (opts.attrs) {
        for (const key of Object.keys(opts.attrs)) {
          if (/^on/i.test(key) || key.toLowerCase() === 'style') {
            throw new Error('el(): 허용되지 않는 속성 ' + key);
          }
          const v = opts.attrs[key];
          if (v === false || v == null) continue;
          node.setAttribute(key, v === true ? '' : String(v));
        }
      }
      if (opts.on) {
        for (const ev of Object.keys(opts.on)) node.addEventListener(ev, opts.on[ev]);
      }
    }
    if (children) {
      for (const c of children) {
        if (c == null || c === false) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  F.utils = {
    DAY_MS,
    pad2,
    toISODate,
    todayISO,
    nowLocalISO,
    parseISODate,
    parseLocalDateTime,
    addDays,
    diffDays,
    formatMD,
    formatWhen,
    cleanText,
    normalize,
    randomId,
    el,
    clear
  };
})(typeof window !== 'undefined' ? window : globalThis);
