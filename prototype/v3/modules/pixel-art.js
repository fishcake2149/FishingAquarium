(() => {
  'use strict';
  const scenes = window.FishingAquariumScenes;
  const base = new URL('../assets/pixel/', document.currentScript.src);
  const ids = ['player','house-scale-study','tree-scale-study', 'tree', 'pine', 'rock', 'shop', 'aquarium', 'tank', 'small-tank', 'fish', 'shrimp', 'bait', 'ice','bed','desk','shelf','kitchen','rug','rod','bench','plant','lamp','fence','chair','table','house-small','house-standard','house-large','house-wood','bus-stop','bus','flower','shrub','signpost','cabinet','aquatic-plant','driftwood','grass-tuft','planter','npc-bruno','npc-rohan','npc-yotri','npc-luka'];
  ids.push(...(window.FishingAquariumMap?.renewedAssets??[]).map(id=>'renewed-'+id));
  const interiors = ['bench','chair','table','shelf','plant','rug','lamp','small-tank','bed','desk','kitchen','cabinet'];
  ids.push(...interiors.map(id => 'interior-' + id), 'interior-furniture-shop');
  const manifest = Object.fromEntries(ids.map(id => [id, new URL(id + '.png', base).href]));
  const loader = scenes.createImageAssetLoader();
  const images = new Map();
  const characters = new Map();
  const ready = Promise.all(ids.map(async id => {
    try {
      const {image} = await loader.load(id, manifest[id]);
      if (id === 'player' && (image.naturalWidth !== 124 || image.naturalHeight !== 148)) {
        throw new Error('Expected a 4 × 4 sheet of 31 × 37 frames');
      }
      images.set(id, image);
      if (id === 'player') characters.set(id, scenes.createSpriteSheet({image, frameWidth:31, frameHeight:37, columns:4}));
      if (id.startsWith('npc-') && image.naturalWidth === 128 && image.naturalHeight === 176) {
        characters.set(id, scenes.createSpriteSheet({image, frameWidth:32, frameHeight:44, columns:4}));
      }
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

  const characterScale = .84;
  const groundOffset = 24;

  function characterShadow(ctx,x,y){
    ctx.fillStyle='rgba(26,31,26,.30)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x),Math.round(y)+groundOffset,12,4,0,0,Math.PI*2);
    ctx.fill();
  }

  function character(ctx, x, y, direction, moving, now, id='player') {
    const sheet=characters.get(id);
    if (!sheet) return false;
    const row = {down:0,left:1,right:2,up:3}[direction] ?? 0;
    const frame = moving ? scenes.animationFrame({elapsed:now / 1000, fps:8, frames:[1,2,3,0]}) : 0;
    const player=id==='player';
    const width=Math.round((player?62:48)*characterScale);
    const height=Math.round((player?74:66)*characterScale);
    // Foot rows in the source sheets. Keep them at the same ground contact
    // even in the side-facing player poses and the raised-foot NPC frame.
    const footRatio=player?((row===1||row===2)?35:36)/37:(frame===2?43:44)/44;
    characterShadow(ctx,x,y);
    sheet.draw(ctx,row*4+frame,Math.round(x-width/2),
      Math.round(y)+groundOffset-Math.round(height*footRatio),width,height);
    return true;
  }

  window.FishingAquariumArt = Object.freeze({manifest:Object.freeze(manifest), ready, draw, character, characterShadow, characterScale, groundOffset, loaded:id=>images.has(id)});
})();
