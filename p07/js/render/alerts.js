/* "먼저 꺼낼 것" 알림 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const { el, clear } = F.utils;
  const M = F.model;

  F.renderAlerts = function (container, state, today, h) {
    clear(container);
    const list = M.alerts(state.items, today, 8);
    if (!list.length) {
      container.appendChild(el('li', { className: 'list-empty', text: '급하게 꺼낼 품목이 없어요.' }));
      return;
    }
    for (const { item, days } of list) {
      const code = M.slotCode(item);
      container.appendChild(
        el('li', { className: 'alert-item' }, [
          el('button', {
            attrs: { type: 'button', 'aria-label': item.name + ' ' + M.ddayLabel(days) + ', 위치 ' + code + '. 눌러서 출고' },
            on: { click: () => h.onOpenItem(item.id) }
          }, [
            el('span', { className: 'badge badge-' + M.statusOf(days), text: M.ddayLabel(days) }),
            el('span', { className: 'alert-name', text: item.name }),
            el('span', { className: 'mono alert-code', text: code })
          ])
        ])
      );
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
