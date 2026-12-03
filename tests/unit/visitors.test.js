const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../../prototype/v3/modules/visitors');
const { SPECIES } = require('../../prototype/v3/modules/game-data');
const { paths } = require('../../prototype/v3/modules/furniture');

test('관람한 수조와 생물을 한 번만 집계하고 가구와 총점을 제한한다', () => {
  const memory = V.experience();
  assert.equal(V.satisfaction(memory), 50);
  V.observe(memory, { id: 'main', species: ['carp'], decor: 99 }, 'carp');
  V.observe(memory, { id: 'main', species: ['shrimp'], decor: 99 }, 'shrimp');
  assert.deepEqual([...memory.species], ['carp']);
  assert.equal(V.satisfaction(memory), 78);
  memory.rooms.add('1,0');
  assert.equal(V.satisfaction(memory), 83);
  memory.misses = 100;
  assert.equal(V.satisfaction(memory), 0);
  memory.misses = 0;
  for (const id of Object.keys(SPECIES)) V.observe(memory, { id, species: [id], decor: 1 }, 'carp');
  assert.equal(V.satisfaction(memory), 100);
});

test('완료된 입장료만 보정하고 기존 금액을 보존한다', () => {
  assert.deepEqual(V.revenue(30), { average: null, rate: 100, net: 30 });
  assert.deepEqual(V.revenue(0, V.empty()), { average: null, rate: 100, net: 0 });
  for (const [sum, rate, net] of [[39, 80, 24], [40, 100, 30], [60, 110, 33], [80, 120, 36]]) {
    assert.deepEqual(V.revenue(30, { count: 1, sum, tickets: 120 }), { average: sum, rate, net });
  }
  assert.equal(V.revenue(30, { count: 2, sum: 180, tickets: 10 }).net, 32);
});

test('대화에서는 실제로 본 생물과 도착한 방만 언급한다', () => {
  const visitor = { phase: 'entering', memory: V.experience(), talks: 0 };
  assert.notEqual(V.dialogue(visitor, SPECIES), V.dialogue(visitor, SPECIES));
  V.observe(visitor.memory, { id: 'main', species: ['carp'], decor: 1 }, 'carp');
  assert.match(V.dialogue(visitor, SPECIES), /잉어/);
  assert.doesNotMatch(V.dialogue(visitor, SPECIES), /민물새우|전시실이 있네요/);
  visitor.memory.rooms.add('0,-1');
  assert(Array.from({ length: 4 }, () => V.dialogue(visitor, SPECIES)).some(line => /안쪽/.test(line)));
  visitor.score = 95;
  assert.match(V.dialogue(visitor, SPECIES), /다음에|추천/);
  visitor.score = 20;
  assert.match(V.dialogue(visitor, SPECIES), /새로운|부족/);
});

test('공유 격자 탐색은 네 방향 통로와 차단 경계를 구분한다', () => {
  const bounds = { minX: -2, minY: -2, maxX: 2, maxY: 2 };
  const open = (x, y) => !x || !y;
  const edge = (x,y,nx,ny) => !(x===1 && nx===2);
  const reached = paths({ x: 0, y: 0 }, bounds, open, undefined, edge);
  for (const target of ['0,-2','-2,0','0,2','1,0']) assert(reached.has(target));
  assert(!reached.has('2,0'));
  assert(!reached.has('1,1'));
});
