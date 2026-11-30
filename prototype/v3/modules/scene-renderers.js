(function exposeSceneRenderers(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FishingAquariumScenes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createSceneRendererModule() {
  'use strict';

  function createImageAssetLoader({ ImageClass = typeof Image === 'undefined' ? null : Image } = {}) {
    const cache = new Map();
    function load(id, source) {
      if (!id || !source) return Promise.reject(new TypeError('asset id and source are required'));
      if (cache.has(id)) return cache.get(id);
      if (!ImageClass) return Promise.reject(new Error('Image loading is unavailable'));
      const promise = new Promise((resolve, reject) => {
        const image = new ImageClass();
        image.onload = () => resolve(Object.freeze({ id, source, image }));
        image.onerror = () => reject(new Error(`Failed to load image asset: ${id}`));
        image.src = source;
      });
      cache.set(id, promise);
      return promise;
    }
    const loadManifest = manifest => Promise.all(Object.entries(manifest).map(([id, source]) => load(id, source)));
    return Object.freeze({ load, loadManifest, has: id => cache.has(id) });
  }

  function createSpriteSheet({ image, frameWidth, frameHeight, columns }) {
    if (!image || frameWidth <= 0 || frameHeight <= 0 || columns <= 0) throw new TypeError('invalid sprite sheet');
    return Object.freeze({
      draw(ctx, frame, x, y, width = frameWidth, height = frameHeight) {
        const sx = (frame % columns) * frameWidth;
        const sy = Math.floor(frame / columns) * frameHeight;
        ctx.drawImage(image, sx, sy, frameWidth, frameHeight, Math.round(x), Math.round(y), Math.round(width), Math.round(height));
      }
    });
  }

  function createTileMap({ width, height, tileSize, layers }) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || tileSize <= 0 || !Array.isArray(layers)) throw new TypeError('invalid tile map');
    return Object.freeze({ width, height, tileSize, layers: layers.map(layer => Object.freeze([...layer])) });
  }

  function animationFrame({ elapsed, fps, frames, loop = true }) {
    if (!frames.length || fps <= 0) return 0;
    const frame = Math.floor(Math.max(0, elapsed) * fps);
    return loop ? frames[frame % frames.length] : frames[Math.min(frame, frames.length - 1)];
  }

  function createSceneRendererRegistry(renderers) {
    const registry = new Map(Object.entries(renderers || {}));
    return Object.freeze({
      render(scene, context) {
        const renderer = registry.get(scene);
        if (!renderer) throw new Error(`Unknown scene renderer: ${scene}`);
        renderer(context);
      },
      scenes: () => Object.freeze([...registry.keys()])
    });
  }

  const wrapSceneRenderer = (scene, draw) => {
    if (typeof draw !== 'function') throw new TypeError(`${scene} draw function is required`);
    return Object.freeze({ scene, render: context => draw(context) });
  };
  const createVillageRenderer = draw => wrapSceneRenderer('village', draw);
  const createShopRenderer = draw => wrapSceneRenderer('shop', draw);
  const createAquariumRenderer = draw => wrapSceneRenderer('aquarium', draw);

  return Object.freeze({ createImageAssetLoader, createSpriteSheet, createTileMap, animationFrame, createSceneRendererRegistry, createVillageRenderer, createShopRenderer, createAquariumRenderer });
});
