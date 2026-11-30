const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../../prototype/v3/modules/game-data.js');

test('v3.1 핵심 밸런스 상수가 보존된다', () => {
  assert.equal(data.TILE, 32);
  assert.equal(data.CONFIG.fixedStep, 1 / 60);
  assert.equal(data.CONFIG.playerSpeed, 170);
  assert.equal(data.CONFIG.castMinDistance, 58);
  assert.equal(data.CONFIG.castMaxDistance, 430);
  assert.equal(data.CONFIG.saveKey, 'fishingAquarium_v31');
});

test('생물, 아이템, 장비 로스터가 기존 기준과 같다', () => {
  assert.equal(Object.keys(data.SPECIES).length, 14);
  assert.deepEqual(Object.keys(data.ITEMS), ['wideBait', 'curiosityBait', 'iceBomb']);
  assert.deepEqual(Object.keys(data.RODS), ['basic', 'wide']);
  assert.deepEqual(Object.keys(data.BOBBERS), ['basic']);
  assert.equal(data.SPECIES.snakehead.price, 40);
  assert.equal(data.RODS.wide.barMult, 1.5);
});
