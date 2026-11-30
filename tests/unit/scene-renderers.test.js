const test = require('node:test');
const assert = require('node:assert/strict');
const scenes = require('../../prototype/v3/modules/scene-renderers.js');

test('장면 레지스트리는 마을·상점·아쿠아리움 렌더러를 독립 호출한다', () => {
  const calls=[];
  const village=scenes.createVillageRenderer(()=>calls.push('village'));
  const shop=scenes.createShopRenderer(()=>calls.push('shop'));
  const aquarium=scenes.createAquariumRenderer(()=>calls.push('aquarium'));
  const registry=scenes.createSceneRendererRegistry({village:village.render,shop:shop.render,aquarium:aquarium.render});
  registry.render('village');registry.render('shop');registry.render('aquarium');
  assert.deepEqual(calls,['village','shop','aquarium']);
  assert.throws(()=>registry.render('mobile'));
});

test('이미지 자산 로더는 논리 ID를 캐시하고 manifest를 불러온다', async () => {
  class FakeImage {
    set src(value) { this.current=value; queueMicrotask(()=>this.onload()); }
  }
  const loader=scenes.createImageAssetLoader({ImageClass:FakeImage});
  const first=loader.load('player','player.png');
  assert.equal(first,loader.load('player','ignored.png'));
  const [asset]=await Promise.all([first]);
  assert.equal(asset.id,'player');
  assert.equal(asset.image.current,'player.png');
  const manifest=await loader.loadManifest({tiles:'tiles.png'});
  assert.equal(manifest[0].source,'tiles.png');
});

test('스프라이트 시트 프레임과 애니메이션 프레임을 계산한다', () => {
  const calls=[];
  const sheet=scenes.createSpriteSheet({image:{},frameWidth:16,frameHeight:24,columns:4});
  sheet.draw({drawImage:(...args)=>calls.push(args)},5,10.2,20.8,32,48);
  assert.deepEqual(calls[0].slice(1),[16,24,16,24,10,21,32,48]);
  assert.equal(scenes.animationFrame({elapsed:.26,fps:8,frames:[3,4,5]}),5);
});

test('타일맵 데이터는 렌더링 자산과 충돌 데이터 없이 구성된다', () => {
  const map=scenes.createTileMap({width:2,height:2,tileSize:32,layers:[[0,1,1,0]]});
  assert.equal(map.tileSize,32);
  assert.deepEqual(map.layers[0],[0,1,1,0]);
});
