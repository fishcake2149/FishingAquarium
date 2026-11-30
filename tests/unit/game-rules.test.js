const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../../prototype/v3/modules/game-data.js');
const rules = require('../../prototype/v3/modules/game-rules.js');

test('생물 출현 조건은 수심, 날씨, 밤 조건을 유지한다', () => {
  assert.equal(rules.speciesEligible(data.SPECIES.snail, 'near', 'rain', 600), true);
  assert.equal(rules.speciesEligible(data.SPECIES.snail, 'near', 'sunny', 600), false);
  assert.equal(rules.speciesEligible(data.SPECIES.snakehead, 'far', 'sunny', 600), true);
  assert.equal(rules.speciesEligible(data.SPECIES.snakehead, 'mid', 'sunny', 600), false);
  assert.equal(rules.speciesEligible(data.SPECIES.divingBeetle, 'near', 'sunny', 600), false);
  assert.equal(rules.speciesEligible(data.SPECIES.divingBeetle, 'near', 'sunny', 1260), true);
  assert.equal(rules.speciesEligible(data.SPECIES.loach, 'far', 'rain', 600), true);
  assert.equal(rules.speciesEligible(data.SPECIES.loach, 'far', 'sunny', 600), false);
});

test('가중치 선택과 호기심 미끼가 결정론적으로 동작한다', () => {
  assert.equal(rules.weightedChoice([{weight: 1, value: 'a'}, {weight: 3, value: 'b'}], () => 0), 'a');
  assert.equal(rules.weightedChoice([{weight: 1, value: 'a'}, {weight: 3, value: 'b'}], () => .99), 'b');
  const normal = rules.chooseBite({depth:'far', weather:'sunny', minute:600, bait:null}, () => .99);
  const curious = rules.chooseBite({depth:'far', weather:'sunny', minute:600, bait:'curiosityBait'}, () => .99);
  assert.ok(normal);
  assert.ok(curious);
  assert.equal(curious.rarity, '고급');
});

test('크기 생성은 기존 3회 평균과 0.1cm 반올림을 유지한다', () => {
  assert.equal(rules.fishSize('crucian', () => 0), 10);
  assert.equal(rules.fishSize('crucian', () => 1), 36);
  assert.equal(rules.fishSize('crucian', () => .5), 23);
});

test('아쿠아리움 평판과 입장료 경제 계산을 유지한다', () => {
  const score = rules.reputation({minnow:2, shrimp:1}, [{type:'smallTank', fish:{goldfish:2}}]);
  assert.equal(score, 8);
  assert.equal(rules.recommendedTicket(score), 5);
  assert.equal(rules.acceptance(5, score), .93);
  assert.equal(rules.acceptance(50, 0), .12);
});

test('낚시 성공, 가방 가득 참, 실패 결과를 구분한다', () => {
  assert.equal(rules.resolveFishingOutcome(true, true), 'caught');
  assert.equal(rules.resolveFishingOutcome(true, false), 'full');
  assert.equal(rules.resolveFishingOutcome(false, true), 'missed');
  assert.equal(rules.catchGaugeAfter(99, true, 1), 100);
  assert.equal(rules.catchGaugeAfter(1, false, 1), 0);
});
