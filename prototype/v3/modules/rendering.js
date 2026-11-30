(function exposeRendering(root, factory) {
  const rendering = factory();
  if (typeof module === 'object' && module.exports) module.exports = rendering;
  if (root) root.FishingAquariumRendering = rendering;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createRenderingModule() {
  'use strict';

  // Logical asset slots stay independent from collision boxes and game rules.
  // Future sprite sheets or tile maps can replace these entries without changing state data.
  const GRAPHICS_RESOURCES = Object.freeze({
    tilesets: Object.freeze({ village: null, aquarium: null, shop: null }),
    sprites: Object.freeze({ player: null, npcs: null, creatures: null }),
    ui: Object.freeze({ atlas: null, font: 'Galmuri11' })
  });

  function createCanvasRenderer({ ctx, camera }) {
    if (!ctx || !camera) throw new TypeError('ctx and camera are required');

    const worldToScreen = (x, y) => ({ x: x - camera.x, y: y - camera.y });
    const visible = (rect, viewport, padding = 120) =>
      rect.x + rect.w >= camera.x - padding &&
      rect.x <= camera.x + viewport.w + padding &&
      rect.y + rect.h >= camera.y - padding &&
      rect.y <= camera.y + viewport.h + padding;

    function pixelText(text, x, y, size = 12, color = '#fff7d2', align = 'left') {
      ctx.save();
      ctx.font = `${size}px Galmuri11, monospace`;
      ctx.textAlign = align;
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#15221fcc';
      ctx.fillText(text, x + 2, y + 2);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    }

    function drawTinyFish(x, y, color, direction) {
      ctx.fillStyle = color;
      ctx.fillRect(x - 7, y - 3, 14, 6);
      ctx.beginPath();
      ctx.moveTo(x - 7 * direction, y);
      ctx.lineTo(x - 12 * direction, y - 6);
      ctx.lineTo(x - 12 * direction, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#263331';
      ctx.fillRect(x + 4 * direction, y - 1, 2, 2);
    }

    return Object.freeze({ worldToScreen, visible, pixelText, drawTinyFish });
  }

  return Object.freeze({ GRAPHICS_RESOURCES, createCanvasRenderer });
});
