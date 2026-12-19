/* 설정: 백업 받기·불러오기, 예시 데이터, 전체 비우기 */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});

  F.initSettings = function (ctx) {
    const dlg = document.getElementById('dlg-settings');
    const msg = document.getElementById('settings-msg');
    const fileInput = document.getElementById('file-import');

    document.getElementById('btn-export').addEventListener('click', () => {
      const text = F.store.exportText(ctx.getState(), ctx.now());
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'my-fridge-backup-' + F.utils.todayISO(ctx.now()) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      msg.textContent = '백업 파일을 내려받았어요.';
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      if (file.size > F.store.MAX_BYTES) {
        msg.textContent = '파일이 너무 커요 (1MB 이하만 가능).';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const res = F.store.importText(String(reader.result));
        if (res.error) {
          msg.textContent = res.error;
          return;
        }
        const n = res.state.items.length;
        if (!root.confirm('지금 데이터를 지우고 백업의 품목 ' + n + '개로 바꿀까요?')) return;
        ctx.commit(res.state, '백업을 불러왔어요 (품목 ' + n + '개' + (res.dropped ? ', 읽을 수 없는 항목 ' + res.dropped + '개 제외' : '') + ')');
        dlg.close();
      };
      reader.onerror = () => {
        msg.textContent = '파일을 읽지 못했어요.';
      };
      reader.readAsText(file);
    });

    document.getElementById('btn-sample').addEventListener('click', () => {
      if (!root.confirm('지금 데이터를 지우고 예시 품목으로 채울까요?')) return;
      ctx.commit(F.buildSample(ctx.now()), '예시 데이터로 채웠어요.');
      dlg.close();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      if (!root.confirm('모든 품목과 기록을 지울까요? 되돌릴 수 없어요.')) return;
      ctx.commit(F.model.emptyState(), '냉장고를 비웠어요.');
      dlg.close();
    });

    return {
      open() {
        msg.textContent = '';
        dlg.showModal();
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
