/* 출고 대화상자 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});
  const { el, clear, formatMD, todayISO } = F.utils;
  const M = F.model;

  F.initOutbound = function (ctx) {
    const dlg = document.getElementById('dlg-outbound');
    const form = document.getElementById('form-outbound');
    const sel = document.getElementById('out-item');
    const qty = document.getElementById('out-qty');
    const info = document.getElementById('out-info');
    const err = document.getElementById('out-error');
    const allBtn = document.getElementById('out-all');
    const submitBtn = form.querySelector('button[type="submit"]');

    function current() {
      return ctx.getState().items.find((i) => i.id === sel.value) || null;
    }

    function updateInfo() {
      const it = current();
      if (!it) {
        info.textContent = '';
        return;
      }
      const days = M.daysLeft(it.expire, todayISO(ctx.now()));
      info.textContent = '위치 ' + M.slotCode(it) + ' · 남은 수량 ' + it.qty + it.unit + ' · 유통기한 ' + formatMD(it.expire) + ' (' + M.ddayLabel(days) + ')';
      qty.max = String(it.qty);
      if (Number(qty.value) > it.qty) qty.value = String(it.qty);
    }

    function setError(msg, field) {
      err.textContent = msg || '';
      qty.removeAttribute('aria-invalid');
      if (field === 'qty') {
        qty.setAttribute('aria-invalid', 'true');
        qty.focus();
      }
    }

    function doOutbound(amount) {
      const res = M.applyOutbound(ctx.getState(), sel.value, amount, ctx.now());
      if (res.error) {
        setError(res.error, res.field);
        return;
      }
      const msg = res.remaining > 0
        ? res.item.name + ' ' + amount + res.item.unit + ' 출고 (남은 ' + res.remaining + res.item.unit + ')'
        : res.item.name + ' 출고 완료, ' + M.slotCode(res.item) + ' 칸이 비었어요';
      ctx.commit(res.state, msg);
      dlg.close();
    }

    sel.addEventListener('change', () => {
      qty.value = '1';
      setError('');
      updateInfo();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      doOutbound(qty.value === '' ? NaN : Number(qty.value));
    });

    allBtn.addEventListener('click', () => {
      const it = current();
      if (it) doOutbound(it.qty);
    });

    return {
      open(itemId) {
        const today = todayISO(ctx.now());
        const items = ctx.getState().items.slice().sort(M.byExpire);
        clear(sel);
        setError('');
        qty.value = '1';
        if (!items.length) {
          sel.appendChild(el('option', { text: '보관 중인 품목이 없어요', attrs: { value: '' } }));
        }
        for (const it of items) {
          const label = it.name + ' · ' + M.slotCode(it) + ' · ' + M.ddayLabel(M.daysLeft(it.expire, today));
          sel.appendChild(el('option', { text: label, attrs: { value: it.id } }));
        }
        if (itemId && items.some((i) => i.id === itemId)) sel.value = itemId;
        const empty = !items.length;
        sel.disabled = empty;
        qty.disabled = empty;
        allBtn.disabled = empty;
        submitBtn.disabled = empty;
        updateInfo();
        dlg.showModal();
        (empty ? dlg.querySelector('[data-close]') : qty).focus();
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
