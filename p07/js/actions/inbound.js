/* 입고 대화상자 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const { el, clear, addDays, todayISO } = F.utils;
  const M = F.model;

  F.initInbound = function (ctx) {
    const dlg = document.getElementById('dlg-inbound');
    const form = document.getElementById('form-inbound');
    const f = {
      name: document.getElementById('in-name'),
      qty: document.getElementById('in-qty'),
      unit: document.getElementById('in-unit'),
      expire: document.getElementById('in-expire'),
      category: document.getElementById('in-category'),
      zone: document.getElementById('in-zone'),
      shelf: document.getElementById('in-shelf')
    };
    const hint = document.getElementById('in-slot-hint');
    const err = document.getElementById('in-error');

    for (const c of F.CATEGORIES) f.category.appendChild(el('option', { text: c, attrs: { value: c } }));
    for (const z of F.ZONES) f.zone.appendChild(el('option', { text: z.id + ' ' + z.name, attrs: { value: z.id } }));

    function fillShelves(preferNo) {
      const zone = F.zones.findZone(f.zone.value);
      const items = ctx.getState().items;
      clear(f.shelf);
      let firstOpen = null;
      for (const s of zone.shelves) {
        const free = M.freeSlots(items, zone.id, s.no).length;
        const opt = el('option', {
          text: zone.id + '-' + s.no + ' ' + s.name + (free ? ' (빈 칸 ' + free + ')' : ' (꽉 참)'),
          attrs: { value: s.no, disabled: free === 0 }
        });
        f.shelf.appendChild(opt);
        if (free && firstOpen == null) firstOpen = s.no;
      }
      const prefer = zone.shelves.find((s) => s.no === preferNo && M.freeSlots(items, zone.id, s.no).length);
      const pick = prefer ? prefer.no : firstOpen;
      if (pick != null) f.shelf.value = String(pick);
      updateHint();
    }

    function updateHint() {
      const items = ctx.getState().items;
      const free = M.freeSlots(items, f.zone.value, Number(f.shelf.value));
      hint.textContent = free.length
        ? '들어갈 칸: ' + f.zone.value + '-' + f.shelf.value + '-' + F.utils.pad2(free[0])
        : '이 구역은 빈 칸이 없어요. 다른 구역을 골라 주세요.';
    }

    function setError(msg, field) {
      err.textContent = msg || '';
      for (const k of Object.keys(f)) f[k].removeAttribute('aria-invalid');
      if (field && f[field]) {
        f[field].setAttribute('aria-invalid', 'true');
        f[field].focus();
      }
    }

    f.zone.addEventListener('change', () => fillShelves());
    f.shelf.addEventListener('change', updateHint);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = M.applyInbound(ctx.getState(), {
        name: f.name.value,
        qty: f.qty.value === '' ? NaN : Number(f.qty.value),
        unit: f.unit.value,
        expire: f.expire.value,
        category: f.category.value,
        zone: f.zone.value,
        shelf: Number(f.shelf.value)
      }, ctx.now());
      if (res.error) {
        setError(res.error, res.field);
        return;
      }
      ctx.commit(res.state, res.item.name + ' 입고 완료 → ' + M.slotCode(res.item));
      dlg.close();
    });

    return {
      open(prefill) {
        const p = prefill || {};
        form.reset();
        setError('');
        f.qty.value = '1';
        f.unit.value = '개';
        f.expire.value = addDays(todayISO(ctx.now()), 7);
        f.category.value = '기타';
        f.zone.value = p.zone || ctx.currentZone();
        fillShelves(p.shelf);
        dlg.showModal();
        f.name.focus();
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
