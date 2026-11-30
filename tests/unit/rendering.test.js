const test = require('node:test');
const assert = require('node:assert/strict');
const { GRAPHICS_RESOURCES, createCanvasRenderer } = require('../../prototype/v3/modules/rendering.js');

function contextSpy() {
  const calls = [];
  const ctx = new Proxy({ calls }, {
    set(target, property, value) {
      calls.push(['set', property, value]);
      target[property] = value;
      return true;
    },
    get(target, property) {
      if (property in target) return target[property];
      return (...args) => calls.push([property, ...args]);
    }
  });
  return ctx;
}

test('렌더링 좌표 변환과 가시성 판정은 카메라만 참조한다', () => {
  const camera = { x: 100, y: 50 };
  const renderer = createCanvasRenderer({ ctx: contextSpy(), camera });
  assert.deepEqual(renderer.worldToScreen(160, 90), { x: 60, y: 40 });
  assert.equal(renderer.visible({x:110,y:60,w:10,h:10}, {w:320,h:180}, 0), true);
  assert.equal(renderer.visible({x:500,y:60,w:10,h:10}, {w:320,h:180}, 0), false);
});

test('픽셀 텍스트와 물고기 드로잉은 Canvas 명령만 생성한다', () => {
  const ctx = contextSpy();
  const renderer = createCanvasRenderer({ ctx, camera:{x:0,y:0} });
  renderer.pixelText('테스트', 10, 20, 9, '#fff', 'center');
  renderer.drawTinyFish(30, 40, '#abc', 1);
  assert.ok(ctx.calls.some(call => call[0] === 'fillText' && call[1] === '테스트'));
  assert.ok(ctx.calls.some(call => call[0] === 'fillRect'));
  assert.equal(GRAPHICS_RESOURCES.sprites.player, null);
});
