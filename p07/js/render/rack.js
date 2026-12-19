/* 구역 목록과 선반(랙) 그리기 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const { el, clear, formatMD, normalize } = F.utils;
  const M = F.model;

  F.renderZones = function (container, state, ui, h) {
    clear(container);
    for (const z of F.ZONES) {
      const count = state.items.filter((i) => i.zone === z.id).length;
      const shelfText = z.shelves.length + (z.unitName === '선반' ? '단' : '칸');
      container.appendChild(
        el('button', {
          className: 'zone-btn',
          attrs: { type: 'button', 'aria-pressed': z.id === ui.zone ? 'true' : 'false', 'data-zone': z.id },
          on: { click: () => h.onSelectZone(z.id) }
        }, [
          el('span', { className: 'stencil zone-chip', text: z.id, attrs: { 'aria-hidden': 'true' } }),
          el('span', { className: 'zone-text' }, [
            el('span', { className: 'zone-name', text: z.name }),
            el('span', { className: 'zone-temp', text: z.temp + ' · ' + z.unitName + ' ' + shelfText })
          ]),
          el('span', { className: 'mono zone-count', text: count, attrs: { 'aria-label': count + '개' } })
        ])
      );
    }
  };

  function badge(days) {
    const st = M.statusOf(days);
    return el('span', { className: 'badge badge-' + st, text: M.ddayLabel(days) });
  }

  function binButton(item, today, h) {
    const days = M.daysLeft(item.expire, today);
    const code = M.slotCode(item);
    return el('button', {
      className: 'bin',
      attrs: {
        type: 'button',
        'data-id': item.id,
        'aria-label': item.name + ', 수량 ' + item.qty + item.unit + ', 유통기한 ' + formatMD(item.expire) + ' ' + M.ddayLabel(days) + ', 위치 ' + code + '. 눌러서 출고'
      },
      on: { click: () => h.onOpenItem(item.id) }
    }, [
      el('span', { className: 'mono bin-code', text: code }),
      el('span', { className: 'bin-body' }, [
        el('span', { className: 'bin-name', text: item.name }),
        el('span', { className: 'bin-qty', text: '수량 ' + item.qty + item.unit }),
        el('span', { className: 'bin-foot' }, [
          el('span', { className: 'mono bin-exp', text: '~' + formatMD(item.expire) }),
          badge(days)
        ])
      ])
    ]);
  }

  function rack(tag, name, note, fill, bins) {
    return el('section', { className: 'rack' }, [
      el('div', { className: 'rack-label' }, [
        el('span', { className: 'mono shelf-tag', text: tag }),
        el('span', { className: 'rack-name', text: name }),
        note ? el('span', { className: 'rack-note', text: '· ' + note }) : null,
        fill ? el('span', { className: 'mono rack-fill', text: fill }) : null
      ]),
      el('div', { className: 'bins' }, bins),
      el('div', { className: 'beam', attrs: { 'aria-hidden': 'true' } })
    ]);
  }

  function emptyBox(text) {
    return el('div', { className: 'empty-state', text });
  }

  F.renderRacks = function (container, state, ui, today, h) {
    clear(container);
    const zone = F.zones.findZone(ui.zone);
    const q = normalize(ui.query);

    // 검색 중: 모든 구역에서 찾아 유통기한 순으로
    if (q) {
      const found = state.items.filter((i) => normalize(i.name).includes(q) || normalize(i.category).includes(q)).sort(M.byExpire);
      if (!found.length) {
        container.appendChild(emptyBox('찾는 품목이 없어요.'));
        return found.length;
      }
      container.appendChild(rack('SEARCH', '검색 결과', '모든 구역', found.length + '개', found.map((i) => binButton(i, today, h))));
      return found.length;
    }

    const zoneItems = state.items.filter((i) => i.zone === zone.id);

    if (ui.sort === 'expire') {
      if (!zoneItems.length) container.appendChild(emptyBox('이 구역은 비어 있어요. "+ 입고"로 채워 보세요.'));
      else container.appendChild(rack('ZONE ' + zone.id, '유통기한 가까운 순', zone.name, zoneItems.length + '개', zoneItems.slice().sort(M.byExpire).map((i) => binButton(i, today, h))));
      return zoneItems.length;
    }

    if (ui.sort === 'category') {
      if (!zoneItems.length) {
        container.appendChild(emptyBox('이 구역은 비어 있어요. "+ 입고"로 채워 보세요.'));
        return 0;
      }
      for (const cat of F.CATEGORIES) {
        const list = zoneItems.filter((i) => i.category === cat).sort(M.byExpire);
        if (list.length) container.appendChild(rack('TYPE', cat, zone.name, list.length + '개', list.map((i) => binButton(i, today, h))));
      }
      return zoneItems.length;
    }

    // 기본: 선반별
    for (const shelf of zone.shelves) {
      const list = zoneItems.filter((i) => i.shelf === shelf.no).sort((a, b) => a.slot - b.slot);
      const bins = list.map((i) => binButton(i, today, h));
      if (list.length < shelf.slots) {
        bins.push(el('button', {
          className: 'bin-empty',
          text: '+ 빈 칸',
          attrs: { type: 'button', 'aria-label': zone.id + '-' + shelf.no + ' ' + shelf.name + '에 입고' },
          on: { click: () => h.onEmptySlot(zone.id, shelf.no) }
        }));
      }
      container.appendChild(rack('SHELF ' + zone.id + '-' + shelf.no, shelf.name, shelf.note, list.length + ' / ' + shelf.slots + '칸', bins));
    }
    return zoneItems.length;
  };
})(typeof window !== 'undefined' ? window : globalThis);
