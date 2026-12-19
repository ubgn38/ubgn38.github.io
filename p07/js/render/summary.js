/* 상단 요약 카드 4개 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const { el, clear } = F.utils;

  F.renderSummary = function (container, s) {
    const cards = [
      { code: 'STOCK', label: '총 보관 품목', value: s.total, unit: '개', tone: '' },
      { code: 'D-' + F.model.WARN_DAYS, label: '유통기한 임박', value: s.warn, unit: '개', tone: s.warn ? 'is-warn' : '' },
      { code: 'EXPIRED', label: '기한 지남', value: s.out, unit: '개', tone: '' },
      { code: 'IN / WEEK', label: '최근 7일 입고', value: s.inWeek, unit: '건', tone: 'is-ok' }
    ];
    clear(container);
    for (const c of cards) {
      container.appendChild(
        el('div', { className: 'stat' }, [
          el('div', { className: 'mono stat-code', text: c.code }),
          el('div', { className: 'stat-label', text: c.label }),
          el('div', { className: 'stat-value-row' }, [
            el('span', { className: 'stencil stat-value ' + c.tone, text: c.value }),
            el('span', { className: 'stat-unit', text: c.unit })
          ])
        ])
      );
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
