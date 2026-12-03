(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FishingAquariumVisitors = factory();
})(globalThis, function () {
  'use strict';

  const profiles = [
    { name: '생물 애호가', diversity: 5, rare: 0, decor: 0, expansion: 4, dwell: 3 },
    { name: '희귀 생물 애호가', diversity: 2, rare: 12, decor: 0, expansion: 5, dwell: 3 },
    { name: '인테리어 애호가', diversity: 2, rare: 0, decor: 7, expansion: 6, dwell: 3 },
    { name: '탐험가', diversity: 2, rare: 0, decor: 0, expansion: 24, dwell: 2 },
    { name: '느긋한 관광객', diversity: 2, rare: 0, decor: 2, expansion: 4, dwell: 5 },
    { name: '빠른 관광객', diversity: 3, rare: 0, decor: 0, expansion: 6, dwell: 1.5 }
  ];
  const summary = stats => stats?.count ? Math.round(stats.sum / stats.count) : null;
  const multiplier = average => average == null ? 100 : average < 40 ? 80 : average < 60 ? 100 : average < 80 ? 110 : 120;
  const empty = () => ({ count: 0, sum: 0, tickets: 0, comment: '' });

  function revenue(base, stats) {
    const average = summary(stats), rate = multiplier(average);
    const eligible = Math.min(base, stats?.tickets || 0);
    return { average, rate, net: base + Math.round(eligible * (rate - 100) / 100) };
  }

  function experience() {
    return { exhibits: new Set(), species: new Set(), rooms: new Set(), preferred: false, decor: 0, misses: 0 };
  }

  function observe(memory, exhibit, preferred) {
    if (memory.exhibits.has(exhibit.id)) return;
    memory.exhibits.add(exhibit.id);
    for (const id of exhibit.species) memory.species.add(id);
    if (exhibit.species.includes(preferred)) memory.preferred = true;
    memory.decor = Math.min(10, Math.max(memory.decor, exhibit.decor * 2));
  }

  function satisfaction(memory) {
    return Math.min(100, Math.max(0, 50 + memory.exhibits.size * 6 + memory.species.size * 4 +
      (memory.preferred ? 8 : 0) + memory.rooms.size * 5 + memory.decor - memory.misses * 5));
  }

  function comment(score) {
    return score >= 80 ? '정말 즐거웠어요. 다음에 또 올게요!' :
      score >= 60 ? '잘 구경하고 갑니다!' : '다음에는 새로운 전시도 보고 싶어요.';
  }

  const speciesLines = {
    carp: '잉어가 생각보다 정말 크네요!',
    goldfish: '금붕어 색깔이 참 예뻐요.',
    shrimp: '작은 새우들이 움직이는 게 귀엽네요.',
    softshell: '자라를 이렇게 가까이서 보는 건 처음이에요.'
  };

  function dialogue(visitor, species) {
    const options = [];
    const { memory } = visitor;
    if (visitor.score != null) {
      options.push(comment(visitor.score), visitor.score >= 80 ? '친구들에게도 추천하고 싶네요.' :
        visitor.score >= 60 ? '천천히 둘러보기 좋았어요.' : '아직 볼거리가 조금 부족한 것 같아요.');
    } else {
      if (visitor.phase === 'viewing' && visitor.goal?.exhibit.species.length) options.push('한참 보고 있어도 질리지 않겠어요.');
      for (const id of memory.species) {
        if (species[id]) options.push(speciesLines[id] || `가까이서 보니 ${species[id].name}의 생김새가 잘 보여요!`);
      }
      if (memory.rooms.size) options.push('안쪽에도 전시실이 있네요!');
      if (memory.decor) options.push('전시실의 가구 덕분에 분위기가 아늑하네요.');
      if (!options.length) options.push('오늘은 어떤 생물을 볼 수 있을까요?', '천천히 둘러봐야겠네요.');
    }
    return options[visitor.talks++ % options.length];
  }

  return { profiles, empty, summary, multiplier, revenue, experience, observe, satisfaction, comment, dialogue };
});
