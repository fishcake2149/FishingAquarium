(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FishingAquariumFurniture = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const limit = 999;
  function stock(state, type) {
    const items = state.placed.filter(item => item.type === type);
    const installed = items.filter(item => !item.stored).length;
    const packed = state.buildInventory[type] || 0;
    return { installed, packed, stored: packed + items.length - installed, total: packed + items.length };
  }

  function purchase(state, definition, store) {
    if (!definition || definition.store !== store) return { error: '이 상점에서는 판매하지 않는 가구입니다.' };
    if (state.money < definition.price) return { error: '골드가 부족합니다.' };
    const { packed } = stock(state, definition.id);
    if (packed >= limit) return { error: '이 가구는 더 보관할 수 없습니다.' };
    return { next: { ...state, money: state.money - definition.price,
      buildInventory: { ...state.buildInventory, [definition.id]: packed + 1 } } };
  }

  function storePlacement(state, item, definition) {
    if (!definition || definition.capacity || item.stored || !state.placed.includes(item)) return null;
    const { packed } = stock(state, item.type);
    if (packed >= limit) return null;
    return { ...state, placed: state.placed.filter(candidate => candidate !== item),
      buildInventory: { ...state.buildInventory, [item.type]: packed + 1 } };
  }

  function place(state, { type, tx, ty, rot }, source, uid) {
    if (source && !state.placed.includes(source)) return null;
    const { packed } = stock(state, type);
    if (!source && !packed) return null;
    const placed = source
      ? state.placed.map(item => item === source ? { ...item, tx, ty, rot, stored: false } : item)
      : [...state.placed, { uid, type, tx, ty, rot, fish: {} }];
    return { ...state, placed, buildInventory: source ? state.buildInventory :
      { ...state.buildInventory, [type]: packed - 1 } };
  }

  // The same four-neighbor traversal serves placement validation and visitor routing.
  function paths(start, { minX, minY, maxX, maxY }, open, destination, edge = () => true, limit = Infinity) {
    const key = (x, y) => x + ',' + y;
    const first = key(start.x, start.y);
    const trace = new Map();
    if (!open(start.x, start.y)) return trace;
    const queue = [start];
    trace.set(first, null);
    for (let index = 0; index < queue.length && index < limit; index++) {
      const { x, y } = queue[index];
      if (destination?.x === x && destination?.y === y) break;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const nx = x + dx, ny = y + dy, next = key(nx, ny);
        if (nx < minX || nx > maxX || ny < minY || ny > maxY || trace.has(next) || !open(nx, ny) || !edge(x, y, nx, ny)) continue;
        trace.set(next, { x, y });
        queue.push({ x: nx, y: ny });
      }
    }
    return trace;
  }

  return Object.freeze({ limit, stock, purchase, storePlacement, place, paths });
});
