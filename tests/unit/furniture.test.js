const test = require('node:test');
const assert = require('node:assert/strict');
const { BUILD_DEFS, FURNITURE_STORE } = require('../../prototype/v3/modules/game-data');
const { purchase, place, storePlacement, stock, paths } = require('../../prototype/v3/modules/furniture');

test('지역 가구점 구매를 검증하고 커밋 전 원본을 유지한다', () => {
  const state = { money: 75, buildInventory: {}, placed: [] };
  const bench = BUILD_DEFS.bench;
  assert.equal(purchase(state, bench, 'different-store').next, undefined);
  assert.equal(purchase(state, BUILD_DEFS.table, FURNITURE_STORE).next, undefined);
  const { next } = purchase(state, bench, FURNITURE_STORE);
  assert.equal(next.money, 0);
  assert.equal(next.buildInventory.bench, 1);
  assert.equal(state.money, 75);
  assert.deepEqual(state.buildInventory, {});
});

test('가구 이동과 반복 회수에서 소유 수량을 보존하고 일반 회수에서 수조를 보호한다', () => {
  let state = { money: 5, buildInventory: { bench: 1 }, placed: [] };
  for (let index = 0; index < 3; index++) {
    state = place(state, { type: 'bench', tx: 2, ty: 2, rot: 0 }, null, 'bench');
    const stale = state.placed[0];
    state = place(state, { type: 'bench', tx: 3, ty: 3, rot: 0 }, stale, 'unused');
    assert.equal(state.placed[0].uid, 'bench');
    assert.equal(storePlacement(state, stale, BUILD_DEFS.bench), null);
    assert.deepEqual(stock(state, 'bench'), { installed: 1, packed: 0, stored: 0, total: 1 });
    state = storePlacement(state, state.placed[0], BUILD_DEFS.bench);
    assert.deepEqual(stock(state, 'bench'), { installed: 0, packed: 1, stored: 1, total: 1 });
    assert.equal(state.money, 5);
  }
  const tank = { uid: 'tank', type: 'smallTank', fish: { carp: 1 } };
  assert.equal(storePlacement({ ...state, placed: [tank] }, tank, BUILD_DEFS.smallTank), null);
});

test('가구로 단절된 통로를 판별하고 남은 길을 경유한다', () => {
  const bounds = { minX: 0, maxX: 4, minY: 0, maxY: 3 };
  const start = { x: 0, y: 2 };
  assert.equal(paths(start, bounds, x => x !== 2).has('4,2'), false);
  const routes = paths(start, bounds, (x, y) => x !== 2 || y === 0);
  assert.equal(routes.has('4,2'), true);
  let point = { x: 4, y: 2 };
  while (point.x !== 2) point = routes.get(point.x + ',' + point.y);
  assert.equal(point.y, 0);
});
