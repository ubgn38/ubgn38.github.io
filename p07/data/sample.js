/* 처음 실행할 때 보여 줄 예시 품목. 유통기한은 오늘 기준으로 계산한다. */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});

  // [이름, 수량, 단위, 구역, 선반, 칸, 종류, 오늘부터 남은 날, 며칠 전 입고]
  const ROWS = [
    ['우유 1L', 1, '팩', 'A', 1, 1, '유제품', 2, 3],
    ['플레인 요거트', 4, '개', 'A', 1, 2, '유제품', 8, 2],
    ['체다 치즈', 1, '봉', 'A', 1, 3, '유제품', 27, 6],
    ['버터', 1, '개', 'A', 1, 4, '유제품', 53, 10],
    ['두유', 3, '팩', 'A', 1, 5, '음료', -1, 12],
    ['김치', 1, '통', 'A', 2, 1, '반찬', 42, 20],
    ['계란', 8, '구', 'A', 2, 2, '반찬', 3, 4],
    ['멸치볶음', 1, '통', 'A', 2, 3, '반찬', 4, 1],
    ['고추장', 1, '통', 'A', 2, 4, '소스·양념', 133, 30],
    ['두부', 1, '모', 'A', 2, 5, '반찬', 2, 1],
    ['닭가슴살', 2, '팩', 'A', 3, 1, '육류', 1, 2],
    ['돼지 앞다리', 500, 'g', 'A', 3, 2, '육류', 5, 1],
    ['고등어', 1, '손', 'A', 3, 3, '생선·해산물', 6, 0],
    ['냉동만두', 2, '봉', 'B', 1, 1, '냉동식품', 90, 14],
    ['아이스크림', 3, '개', 'B', 1, 2, '냉동식품', 120, 5],
    ['얼린 소고기', 1, '팩', 'B', 2, 1, '육류', 60, 9],
    ['애호박', 1, '개', 'C', 1, 1, '채소·과일', 4, 2],
    ['사과', 5, '개', 'C', 1, 2, '채소·과일', 12, 3],
    ['간장', 1, '병', 'D', 1, 1, '소스·양념', 200, 40],
    ['탄산수', 4, '병', 'D', 2, 1, '음료', 150, 7]
  ];

  F.buildSample = function (now) {
    const U = F.utils;
    const today = U.todayISO(now);
    const items = [];
    const logs = [];
    ROWS.forEach((r, idx) => {
      const inDate = U.addDays(today, -r[8]);
      const inAt = inDate + 'T' + U.pad2(9 + (idx % 10)) + ':' + U.pad2((idx * 7) % 60);
      const item = {
        id: U.randomId(), name: r[0], qty: r[1], unit: r[2], zone: r[3], shelf: r[4], slot: r[5],
        category: r[6], expire: U.addDays(today, r[7]), inAt
      };
      items.push(item);
      logs.push({ id: U.randomId(), type: 'IN', name: item.name, qty: item.qty, unit: item.unit, code: F.model.slotCode(item), at: inAt });
    });
    logs.sort((a, b) => b.at.localeCompare(a.at));
    return { version: 1, items, logs };
  };
})(typeof window !== 'undefined' ? window : globalThis);
