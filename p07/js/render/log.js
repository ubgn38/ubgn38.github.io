/* 최근 입출고 기록 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const { el, clear, formatWhen } = F.utils;

  F.renderLog = function (container, state, now, limit) {
    clear(container);
    const list = state.logs.slice(0, limit || 8);
    if (!list.length) {
      container.appendChild(el('li', { className: 'list-empty', text: '아직 기록이 없어요.' }));
      return;
    }
    for (const lg of list) {
      const isIn = lg.type === 'IN';
      const text = lg.name + ' ' + lg.qty + lg.unit + (isIn ? ' → ' : ' ← ') + lg.code;
      container.appendChild(
        el('li', { className: 'log-item' }, [
          el('span', { className: 'mono log-type ' + (isIn ? 'is-in' : 'is-out'), text: lg.type, attrs: { 'aria-label': isIn ? '입고' : '출고' } }),
          el('span', { className: 'log-text' }, [
            el('span', { className: 'log-item-text', text }),
            el('span', { className: 'mono log-when', text: formatWhen(lg.at, now) })
          ])
        ])
      );
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
