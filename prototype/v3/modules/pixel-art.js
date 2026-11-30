(() => {
  'use strict';
  const scenes = window.FishingAquariumScenes;
  const base = new URL('../assets/pixel/', document.currentScript.src);
  const ids = ['player', 'tree', 'pine', 'rock', 'shop', 'aquarium', 'tank', 'small-tank', 'fish', 'shrimp', 'bait', 'ice','bed','desk','shelf','kitchen','rug','rod','bench','plant','lamp','fence','chair','table','house-small','house-standard','house-large','house-wood'];
  const manifest = Object.fromEntries(ids.map(id => [id, new URL(id + '.png', base).href]));
  const loader = scenes.createImageAssetLoader();
  const images = new Map();
  let player;
  const ready = Promise.all(ids.map(async id => {
    try {
      const {image} = await loader.load(id, manifest[id]);
      if (id === 'player' && (image.naturalWidth !== 124 || image.naturalHeight !== 148)) {
        throw new Error('Expected a 4 × 4 sheet of 31 × 37 frames');
      }
      images.set(id, image);
      if (id === 'player') player = scenes.createSpriteSheet({image, frameWidth:31, frameHeight:37, columns:4});
    } catch (error) {
      console.warn('Pixel art fallback:', id, error);
    }
  }));

  function draw(ctx, id, x, y, width, height) {
    const image = images.get(id);
    if (!image) return false;
    ctx.drawImage(image, Math.round(x), Math.round(y), Math.round(width), Math.round(height));
    return true;
  }

  function character(ctx, x, y, direction, moving, now) {
    if (!player) return false;
    const row = {down:0,left:1,right:2,up:3}[direction] ?? 0;
    const frame = moving ? scenes.animationFrame({elapsed:now / 1000, fps:8, frames:[1,2,3,0]}) : 0;
    player.draw(ctx, row * 4 + frame, x - 31, y - 49, 62, 74);
    return true;
  }

  window.FishingAquariumArt = Object.freeze({manifest:Object.freeze(manifest), ready, draw, character, loaded:id=>images.has(id)});
})();
