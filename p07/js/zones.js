/* 보관 구역·선반 정의. 냉장고 구조가 다르면 이 파일만 고치면 된다. */
(function (root) {
  'use strict';
  const F = (root.Fridge = root.Fridge || {});

  const ZONES = [
    {
      id: 'A', name: '냉장실', temp: '2–4°C', unitName: '선반',
      shelves: [
        { no: 1, name: '상단 선반', note: '유제품 · 음료', slots: 6 },
        { no: 2, name: '중단 선반', note: '반찬 · 소스', slots: 6 },
        { no: 3, name: '하단 선반', note: '육류 · 생선', slots: 6 }
      ]
    },
    {
      id: 'B', name: '냉동실', temp: '-18°C', unitName: '서랍',
      shelves: [
        { no: 1, name: '상단 서랍', note: '냉동식품', slots: 6 },
        { no: 2, name: '하단 서랍', note: '얼린 고기 · 얼음', slots: 6 }
      ]
    },
    {
      id: 'C', name: '야채칸', temp: '4–7°C', unitName: '서랍',
      shelves: [
        { no: 1, name: '야채 서랍', note: '채소 · 과일', slots: 6 }
      ]
    },
    {
      id: 'D', name: '도어 포켓', temp: '4–6°C', unitName: '포켓',
      shelves: [
        { no: 1, name: '상단 포켓', note: '소스 · 양념', slots: 4 },
        { no: 2, name: '중단 포켓', note: '음료', slots: 4 },
        { no: 3, name: '하단 포켓', note: '큰 병', slots: 4 }
      ]
    }
  ];

  const CATEGORIES = ['유제품', '음료', '반찬', '소스·양념', '육류', '생선·해산물', '채소·과일', '냉동식품', '기타'];

  function findZone(id) {
    return ZONES.find((z) => z.id === id) || null;
  }

  function findShelf(zoneId, no) {
    const z = findZone(zoneId);
    return z ? z.shelves.find((s) => s.no === no) || null : null;
  }

  function zoneSlotCount(zoneId) {
    const z = findZone(zoneId);
    return z ? z.shelves.reduce((sum, s) => sum + s.slots, 0) : 0;
  }

  F.ZONES = ZONES;
  F.CATEGORIES = CATEGORIES;
  F.zones = { findZone, findShelf, zoneSlotCount };
})(typeof window !== 'undefined' ? window : globalThis);
