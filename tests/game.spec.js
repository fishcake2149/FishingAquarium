const { test, expect } = require('@playwright/test');

const SAVE_KEY = 'fishingAquarium_v31';
const VILLAGE6='/prototype/v3/?map=village6';

async function clickWorld(page,x,y){
  await expect(page.locator('#sceneFade')).not.toHaveClass(/active/);
  const canvas=page.locator('#worldCanvas');
  const point=await canvas.evaluate((el,{x,y})=>{
    const c=window.FishingAquariumDebug.camera(),r=el.getBoundingClientRect();
    return{x:(x-c.x)*r.width/el.width,y:(y-c.y)*r.height/el.height};
  },{x,y});
  await canvas.click({position:point});
}

const newBuildings=[
  ['aquarium',544,276,192,736],['shop',586,612,544,704],
  ['rohan',151,312,176,252],['yotri',268,308,192,284],['luka',157,565,160,284],
  ['workshop',326,694,208,284],['resident',144,742,176,284]
];
for(const [id,x,bottom,exitX,exitY] of newBuildings){
  test('6단계 건물 입장·이동·퇴장 '+id,async({page},info)=>{
    await page.addInitScript(({x,bottom})=>localStorage.setItem('fishingAquarium_village6',JSON.stringify({
      version:31,absoluteMinutes:540,scene:'village',player:{x,y:bottom+40,dir:'up'},
      story:{stage:2,firstTankRepaired:true},aquarium:{displayed:{crucian:2,shrimp:1}}
    })),{x,bottom});
    await page.goto(VILLAGE6);
    await expect(page.locator('#worldCanvas')).toBeVisible();
    await page.waitForFunction(()=>{
      const debug=window.FishingAquariumDebug;
      const y=debug.player().y,h=debug.viewport().height;
      return Math.abs(debug.camera().y-Math.max(0,Math.min(896-h,y-h/2)))<2;
    });
    await clickWorld(page,x,bottom-16);
    const inside=['shop','aquarium'].includes(id)?id:'home';
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe(inside);
    const blocked=await page.evaluate(({id,inside})=>{
      const map=window.FishingAquariumMap.villagePreset();
      const items=inside==='home'?map.scenes.village.objects.find(o=>o.id==='custom:'+id).room.objects:map.scenes[inside].objects;
      return items.filter(o=>o.collision).every(o=>!window.FishingAquariumDebug.canStand(o.x+o.collision.x+o.collision.w/2,o.y+o.collision.y+o.collision.h/2));
    },{id,inside});
    expect(blocked).toBe(true);
    await page.screenshot({path:info.outputPath(id+'.png')});
    const start=await page.evaluate(()=>window.FishingAquariumDebug.player().x);
    await page.keyboard.down('KeyA');await page.waitForTimeout(180);await page.keyboard.up('KeyA');
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.player().x)).toBeLessThan(start);
    await clickWorld(page,exitX,exitY);
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
    const outside=await page.evaluate(()=>window.FishingAquariumDebug.player());
    expect(outside.x).toBeCloseTo(x,0);
    expect(outside.y).toBeCloseTo(bottom+40,-1);
  });
}

test('6단계 전체 지도 프리셋이 편집기에서 열리고 저장된다',async({page},info)=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#village6').click();
  await expect(page.locator('#status')).toContainText('6단계 마을 프리셋');
  await page.locator('#save').click();
  await expect(page.locator('#warnings')).not.toContainText('누락');
  await expect(page.locator('#warnings')).not.toContainText('통로를 확인');
  await page.screenshot({path:info.outputPath('village-overview.png')});
});

test('6단계 광장에서 주요 시설과 연못까지 걷는 경로가 있다',async({page})=>{
  await page.goto(VILLAGE6);
  await expect(page.locator('#worldCanvas')).toBeVisible();
  expect(await page.evaluate(()=>{
    const stand=window.FishingAquariumDebug.canStand;
    const route=[[368,480]],seen=new Set(['368,480']);
    for(let i=0;i<route.length;i++){
      const [x,y]=route[i];
      for(const [dx,dy] of [[16,0],[-16,0],[0,16],[0,-16]]){
        const a=x+dx,b=y+dy,key=a+','+b;
        if(!seen.has(key)&&stand(a,b)&&stand(x+dx/2,y+dy/2)){seen.add(key);route.push([a,b]);}
      }
    }
    return [[544,316],[586,652],[151,352],[268,348],[157,605],[326,734],[144,782],[897,480]].every(([x,y])=>route.some(([a,b])=>Math.hypot(x-a,y-b)<20));
  })).toBe(true);
});

test('6단계 브루노 튜토리얼 대화가 열린다',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('fishingAquarium_village6',JSON.stringify({
    version:31,absoluteMinutes:540,scene:'village',player:{x:341,y:758,dir:'up'}
  })));
  await page.goto(VILLAGE6);
  await expect(page.locator('#interactionHint')).toContainText('브루노');
  await clickWorld(page,341,726);
  await expect(page.locator('#modalContent')).toContainText('브루노');
  await expect(page.locator('#modalContent')).toContainText('여과장치');
});

test('6단계 연못에서 낚시 미니게임에 진입한다',async({page})=>{
  await page.addInitScript(()=>{
    Math.random=()=>.3;
    localStorage.setItem('fishingAquarium_village6',JSON.stringify({
      version:31,absoluteMinutes:540,scene:'village',player:{x:878,y:480,dir:'right'},
      story:{stage:1,firstTankRepaired:true}
    }));
  });
  await page.goto(VILLAGE6);
  await page.locator('#worldCanvas').hover({position:{x:640,y:360}});
  await page.mouse.down();
  await expect(page.locator('#castDepthHint')).toHaveText(/.+ · .+/);
  await page.mouse.up();
  await expect(page.locator('#fishingOverlay')).toBeVisible({timeout:6000});
});

test('빈 마을을 만들고 타일과 개별 주택 내부를 저장한다',async({page},info)=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  page.on('dialog',dialog=>dialog.accept());
  await page.locator('#newMap').click();
  await expect(page.locator('#objects button')).toHaveCount(0);
  await expect(page.locator('#warnings')).toContainText('필수 배치 누락');
  await page.locator('#cols').fill('32');await page.locator('#cols').press('Tab');
  await page.locator('#rows').fill('24');await page.locator('#rows').press('Tab');
  await page.locator('#fit').click();
  const canvas=page.locator('#canvas');
  await page.locator('#tileTool').selectOption('rect');
  await page.locator('#tileKind').selectOption('mid');
  const b=await canvas.boundingBox();
  await page.mouse.move(b.x+260,b.y+180);await page.mouse.down();
  await page.mouse.move(b.x+400,b.y+300,{steps:6});await page.mouse.up();
  await page.locator('#palette').getByRole('button',{name:'작은 주택',exact:true}).click();
  await canvas.click({position:{x:160,y:130}});
  await page.locator('#save').click();
  await page.screenshot({path:info.outputPath('free-village.png')});
  await page.locator('#room').click();
  await page.locator('#cols').fill('16');await page.locator('#cols').press('Tab');
  await page.locator('#fit').click();
  await page.getByRole('tab',{name:'시설'}).click();
  await page.locator('#palette').getByRole('button',{name:'벤치',exact:true}).click();
  await canvas.click({position:{x:150,y:160}});
  await page.locator('#save').click();
  await page.screenshot({path:info.outputPath('house-interior.png')});
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.village);
  expect(saved).toMatchObject({blank:true,width:1024,height:768});
  expect(Object.values(saved.tiles).filter(t=>t==='mid').length).toBeGreaterThan(8);
  expect(saved.objects[0].room.width).toBe(512);
  expect(saved.objects[0].room.objects[0].asset).toBe('bench');
  await page.locator('#preset').click();
  await expect(page.locator('#objects button').first()).toBeVisible();
});

test('새 마을의 주택에 들어갔다가 원래 문 앞으로 돌아온다',async({page})=>{
  await seedFreeMap(page,{spawn:{x:240,y:452},house:true});
  await page.goto('/prototype/v3/?map=draft&start=village');
  await page.waitForFunction(()=>window.FishingAquariumDebug?.viewport().scene==='village');
  await clickWorld(page,240,330);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('home');
  await clickWorld(page,256,286);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
});

test('직접 칠한 새 호수에서 기존 낚시 미니게임이 시작된다',async({page})=>{
  await seedFreeMap(page,{spawn:{x:224,y:480},lake:true});
  await page.goto('/prototype/v3/?map=draft&start=village');
  await page.keyboard.down('KeyD');await page.waitForTimeout(100);await page.keyboard.up('KeyD');
  await page.locator('#worldCanvas').hover({position:{x:640,y:360}});
  await page.mouse.down();
  await expect(page.locator('#castDepthHint')).toHaveText(/.+ · .+/);
  await page.mouse.up();
  await expect(page.locator('#fishingOverlay')).toBeVisible({timeout:6000});
});

test('새 마을에 배치한 실제 상점과 변경된 내부를 연결한다',async({page})=>{
  await page.addInitScript(()=>{
    const map={version:1,scenes:{
      village:{blank:true,width:1024,height:768,tiles:{},objects:[
        {id:'spawn:player',x:240,y:452,w:24,h:32},
        {id:'building:shop',asset:'shop',x:192,y:320,w:96,h:96,collision:{x:0,y:0,w:96,h:96}}
      ]},
      aquarium:{width:1472,height:864,objects:[]},
      shop:{width:896,height:640,objects:[{id:'fixture:exit',asset:'exit',x:352,y:544,w:96,h:64}]}
    }};
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify(map));
  });
  await page.goto('/prototype/v3/?map=draft&start=village');
  const canvas=page.locator('#worldCanvas');
  await canvas.click({position:{x:240,y:340}});
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('shop');
  await canvas.click({position:{x:400,y:550}});
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
});

async function seedFreeMap(page,{spawn,house,lake}){
  await page.addInitScript(({spawn,house,lake})=>{
    const objects=[{id:'spawn:player',...spawn,w:24,h:32}];
    if(house)objects.push({id:'custom:house-1',asset:'house-small',x:192,y:320,w:96,h:96,room:{width:512,height:320,objects:[]},collision:{x:0,y:0,w:96,h:96}});
    const tiles={};
    if(lake)for(let x=9;x<20;x++)for(let y=11;y<20;y++)tiles[x+','+y]='mid';
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{village:{blank:true,width:1024,height:768,objects,tiles},aquarium:{width:1472,height:864,objects:[]}}}));
  },{spawn,house,lake});
}

test('맵 에디터에서 배치, 드래그, 리사이즈, 복제, 삭제, 이력과 저장을 검증한다', async ({page},testInfo)=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  await page.locator('#scene').selectOption('aquarium');
  await page.getByRole('tab',{name:'자연'}).click();
  await page.locator('#palette').getByRole('button',{name:'바위',exact:true}).click();
  const canvas=page.locator('#canvas');
  await canvas.click({position:{x:330,y:380}});
  await expect(page.locator('#properties p')).toHaveText(/^custom:/);
  const x=page.locator('#properties').getByLabel('X',{exact:true});
  const w=page.locator('#properties').getByLabel('너비',{exact:true});
  const initial=await x.inputValue();
  const bounds=await canvas.boundingBox();
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.wheel(0,-400);
  await page.locator('#objects [data-object^="custom:"]').click();
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width/2+70,bounds.y+bounds.height/2+30,{steps:5});
  await page.mouse.up();
  await expect(x).not.toHaveValue(initial);
  await w.fill('96');await w.press('Tab');
  await expect(w).toHaveValue('96');
  await page.locator('#duplicate').click();
  await expect(page.locator('#objects [data-object^="custom:"]')).toHaveCount(2);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#delete').click();
  await expect(page.locator('#objects [data-object^="custom:"]')).toHaveCount(1);
  await page.locator('#undo').click();
  await expect(page.locator('#objects [data-object^="custom:"]')).toHaveCount(2);
  await page.locator('#redo').click();
  await expect(page.locator('#objects [data-object^="custom:"]')).toHaveCount(1);
  await page.locator('#save').click();
  const download=page.waitForEvent('download');
  await page.locator('#export').click();
  const file=await (await download).path();
  await page.reload();
  await expect(page.locator('#status')).toContainText('저장한 초안');
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#status')).toHaveText('JSON을 불러왔습니다.');
  await page.locator('#scene').selectOption('aquarium');
  await expect(page.locator('#objects [data-object^="custom:"]')).toHaveCount(1);
  await page.locator('#objects [data-object="fixture:tank"]').click();
  await page.locator('#fit').click();
  await page.screenshot({path:testInfo.outputPath('map-editor.png')});
  const popup=page.waitForEvent('popup');
  await page.locator('#play').click();
  const game=await popup;
  await game.waitForURL(/map=draft&start=aquarium/);
  await expect(game.locator('#worldCanvas')).toBeVisible();
  await expect.poll(()=>game.evaluate(()=>window.FishingAquariumDebug?.viewport().scene)).toBe('aquarium');
});

test('편집한 충돌 사각형이 플레이어 이동을 막는다',async({page})=>{
  await page.addInitScript(()=>{
    const map={version:1,scenes:{
      village:{width:3584,height:2304,objects:[{id:'custom:barrier',asset:'rock',x:248,y:440,w:32,h:96,collision:{x:0,y:0,w:32,h:96}}]},
      aquarium:{width:1472,height:864,objects:[]}
    }};
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify(map));
  });
  await page.goto('/prototype/v3/?map=draft&start=village');
  await expect(page.locator('#worldCanvas')).toBeVisible();
  await page.keyboard.down('KeyD');await page.waitForTimeout(500);await page.keyboard.up('KeyD');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapPlay_v1'))?.player.x),{timeout:8000}).toBeGreaterThan(224);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapPlay_v1')).player.x)).toBeLessThan(248);
});

test('PC 테스트 페이지는 배포 저장과 분리되고 오래된 좌표를 복구한다', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('fishingAquarium_v31', '{"version":31,"money":999}');
    localStorage.setItem('fishingAquarium_playtest_stage45', JSON.stringify({
      version:31, money:51, scene:'aquarium', player:{x:1950,y:960,dir:'up'},
      placed:[{uid:'old-tank',type:'smallTank',tx:58,ty:28,rot:0,fish:{crucian:1}}]
    }));
  });
  await page.goto('/playtest/');
  await expect(page).toHaveTitle(/PC 플레이 테스트/);
  await expect(page.locator('#moneyText')).toHaveText('51G');
  expect(await page.evaluate(() => window.FishingAquariumDebug.saveStatus().issues)).toContain('player: blocked position repaired');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('fishingAquarium_playtest_stage45')).player.x), {timeout:8000}).toBe(192);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fishingAquarium_playtest_stage45')));
  expect(saved.placed[0]).toMatchObject({uid:'old-tank', fish:{crucian:1}});
  expect(saved.placed[0].tx).toBeLessThan(44);
  expect((await readSave(page)).money).toBe(999);
  expect(errors).toEqual([]);
});

test('실제 게임에서 임시 PNG를 로드하고 아쿠아리움에 입장한다', async ({ page }, testInfo) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({
    version:31, absoluteMinutes:540, player:{x:736,y:550,dir:'up'},
    story:{stage:2,firstTankRepaired:true}, aquarium:{displayed:{crucian:2,shrimp:1}},inventory:{fish:{minnow:2}}
  })), SAVE_KEY);
  await page.goto('/prototype/v3/');
  const missing = await page.evaluate(async () => {
    const art = window.FishingAquariumArt;
    await art.ready;
    return Object.keys(art.manifest).filter(id => !art.loaded(id));
  });
  expect(missing).toEqual([]);
  await expect(page.locator('#interactionHint')).toContainText('아쿠아리움');
  await page.screenshot({path:testInfo.outputPath('village.png')});
  const canvas = page.locator('#worldCanvas');
  await canvas.click({position:{x:640,y:300}});
  await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.viewport().scene)).toBe('aquarium');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1400);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(360);
  await page.keyboard.up('KeyW');
  const path = testInfo.outputPath('aquarium.png');
  await page.screenshot({path});
  await testInfo.attach('aquarium', {path, contentType:'image/png'});
  await canvas.click({position:{x:420,y:300}});
  await expect(page.locator('#modalContent')).toContainText('메인 수조');
  await page.locator('[data-position="0"]').click();
  await page.getByRole('button',{name:'선택 슬롯에서 전시'}).click();
  let saved=await readSave(page);
  expect(saved.inventory.fish.minnow).toBe(1);
  expect(saved.aquarium.displayed.minnow).toBe(1);
  await page.locator('[data-tank-fish="minnow"]').click();
  await page.getByRole('button',{name:'가방으로 회수'}).click();
  saved=await readSave(page);
  expect(saved.inventory.fish.minnow).toBe(2);
  expect(saved.aquarium.displayed.minnow).toBeUndefined();
});

test('마을에서 상점에 들어가 계산대를 이용한다', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({
    version:31, absoluteMinutes:540, player:{x:1392,y:1285,dir:'up'},money:500,inventory:{fish:{minnow:2}}
  })), SAVE_KEY);
  await page.goto('/prototype/v3/');
  await expect(page.locator('#interactionHint')).toContainText('상점');
  await page.locator('#worldCanvas').click({position:{x:640,y:300}});
  await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.viewport().scene)).toBe('shop');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1800);
  await page.keyboard.up('KeyW');
  await expect(page.locator('#interactionHint')).toContainText('계산대');
  await page.locator('#worldCanvas').click({position:{x:544,y:256}});
  await expect(page.locator('#modalContent')).toContainText('마르코의 연못 상점');
  const shop=page.locator('.shop-workspace');
  await expect(shop.getByRole('region',{name:'인벤토리 슬롯'})).toBeVisible();
  for(const id of ['wide','wideBait']){
    await shop.locator(`[data-shop="product"][data-id="${id}"]`).click();
    await shop.locator('[data-shop="buy"]').click();
  }
  await shop.locator('[data-shop="tab"][data-mode="sell"]').click();
  await shop.locator('[data-shop="selectSale"][data-index="0"]').click();
  await shop.locator('[data-shop="reviewSale"]').click();
  await shop.locator('[data-shop="confirm"]').click();
  const saved=await readSave(page);
  expect(saved.money).toBe(257);
  expect(saved.inventory.slots).toEqual(expect.arrayContaining([
    expect.objectContaining({kind:'rod',id:'wide',q:1}),
    expect.objectContaining({kind:'item',id:'wideBait',q:1}),
    expect.objectContaining({kind:'fish',id:'minnow',q:1})
  ]));
  expect(saved.equipment.rod).toBe('basic');
});

async function openFreshGame(page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/prototype\/v3\/$/);
  await page.evaluate(key => localStorage.removeItem(key), SAVE_KEY);
  await page.reload();
  await expect(page.locator('#worldCanvas')).toBeVisible();
}

async function readSave(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
}

async function openDeterministicFishing(page, randomValue, query = '', extra = {}) {
  await page.addInitScript(({ key, value, randomValue: fixedRandom }) => {
    Math.random = () => fixedRandom;
    if(!localStorage.getItem(key))localStorage.setItem(key, JSON.stringify(value));
  }, {
    key: SAVE_KEY,
    randomValue,
    value: {
      version: 31,
      absoluteMinutes: 480,
      weather: 'sunny',
      scene: 'village',
      player: { x: 2240, y: 1260, dir: 'down' },
      ...extra
    }
  });
  await page.goto('/prototype/v3/' + query);
  const canvas = page.locator('#worldCanvas');
  await canvas.hover({ position: { x: 640, y: 360 } });
  await page.mouse.down();
  await expect(page.locator('#castDepthHint')).toHaveText(/.+ · .+/);
  await page.mouse.up();
  await expect(page.locator('#fishingOverlay')).toBeVisible({ timeout: 6_000 });
}

async function trackFishingState(page) {
  let holding = false;
  for (let i = 0; i < 360 && await page.locator('#fishingOverlay').isVisible(); i++) {
    const angles = await page.evaluate(() => window.FishingAquariumDebug?.fishingSnapshot());
    if (!angles) {
      await page.waitForTimeout(25);
      continue;
    }
    const difference = Math.atan2(Math.sin(angles.fishAngle - angles.barAngle), Math.cos(angles.fishAngle - angles.barAngle));
    const shouldHold = difference > 0;
    if (shouldHold !== holding) {
      if (shouldHold) await page.mouse.down();
      else await page.mouse.up();
      holding = shouldHold;
    }
    await page.waitForTimeout(25);
  }
  if (holding) await page.mouse.up();
}

test('게임이 v3.1 기준판으로 부팅된다', async ({ page }) => {
  await openFreshGame(page);
  await expect(page).toHaveTitle('낚시 아쿠아리움 · 연못 마을');
  await expect(page.locator('#timeText')).toHaveText(/\d{2}:\d{2}/);
  await expect(page.locator('#questTitle')).toHaveText('다시 물이 흐르도록');
  await expect(page.locator('#bagUsage')).toHaveText('0/9');
  await expect(page.locator('#worldCanvas')).toHaveAttribute('width', /\d+/);
});

test('WASD 이동이 플레이어 위치를 변경하고 자동 저장된다', async ({ page }) => {
  await openFreshGame(page);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(6_200);

  const saved = await readSave(page);
  expect(saved.player.x).toBeGreaterThan(7 * 32);
  expect(saved.player.y).toBeCloseTo(15 * 32, 0);
});

test('NPC 상호작용으로 브루노 대화가 열린다', async ({ page }) => {
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, JSON.stringify(value));
  }, {
    key: SAVE_KEY,
    value: {
      version: 31,
      absoluteMinutes: 480,
      weather: 'sunny',
      scene: 'village',
      player: { x: 62 * 32, y: 39.2 * 32, dir: 'up' }
    }
  });
  await page.goto('/prototype/v3/');
  await expect(page.locator('#interactionHint')).toContainText('브루노와 대화');

  for (let attempt = 0; attempt < 5 && !await page.locator('#modalLayer').isVisible(); attempt++) {
    const bruno = await page.evaluate(() => window.FishingAquariumDebug.npcCanvasPosition('bruno'));
    expect(bruno).not.toBeNull();
    await page.locator('#worldCanvas').click({ position: bruno });
    await page.waitForTimeout(50);
  }

  await expect(page.locator('#modalLayer')).toBeVisible();
  await expect(page.locator('#modalContent')).toContainText('브루노');
  await expect(page.locator('#modalContent')).toContainText('메인 수조');
});

test('가방, 도감, 장비, 아쿠아리움 주요 UI가 열린다', async ({ page }) => {
  await openFreshGame(page);

  const panels = [
    ['inventory', '가방 · 0/9칸'],
    ['codex', '연못 생물 도감 · 0/14'],
    ['equipment', '낚시 장비'],
    ['aquarium', '아쿠아리움 상태']
  ];

  for (const [panel, text] of panels) {
    await page.locator(`[data-panel="${panel}"]`).click();
    await expect(page.locator('#modalLayer')).toBeVisible();
    await expect(page.locator('#modalContent')).toContainText(text);
    await page.keyboard.press('Escape');
    await expect(page.locator('#modalLayer')).toBeHidden();
  }
});

test('연못가에서 캐스팅 후 낚시 미니게임에 진입한다', async ({ page }) => {
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, JSON.stringify(value));
  }, {
    key: SAVE_KEY,
    value: {
      version: 31,
      absoluteMinutes: 480,
      day: 1,
      minute: 480,
      weather: 'sunny',
      money: 0,
      scene: 'village',
      player: { x: 2240, y: 1260, dir: 'down' }
    }
  });
  await page.goto('/prototype/v3/');

  const canvas = page.locator('#worldCanvas');
  await canvas.hover({ position: { x: 640, y: 360 } });
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();

  await expect(page.locator('#castGauge')).toBeHidden();
  await expect(page.locator('#fishingOverlay')).toBeVisible({ timeout: 6_000 });
  await expect(page.locator('#fishingSpecies')).not.toHaveText('');
  await expect(page.locator('#fishingDifficulty')).toHaveText(/난이도 [1-3]/);
});

test('인벤토리 스택과 저장 데이터가 재로드 후 유지된다', async ({ page }) => {
  const seededState = {
      version: 31,
      absoluteMinutes: 600,
      weather: 'cloudy',
      money: 125,
      scene: 'village',
      player: { x: 224, y: 480, dir: 'right' },
      inventory: {
        capacity: 9,
        fish: { crucian: 2 },
        items: { wideBait: 3, curiosityBait: 0, iceBomb: 1 }
      }
  };
  await page.addInitScript(({ key, value }) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem('seeded', '1');
    }
  }, { key: SAVE_KEY, value: seededState });
  await page.goto('/prototype/v3/');

  await expect(page.locator('#moneyText')).toHaveText('125G');
  await expect(page.locator('#bagUsage')).toHaveText('3/9');
  await page.locator('[data-panel="inventory"]').click();
  await expect(page.locator('#modalContent')).toContainText('붕어');
  await expect(page.locator('#modalContent')).toContainText('×2');
  await expect(page.locator('#modalContent')).toContainText('와이드 미끼');
  await expect(page.locator('#modalContent')).toContainText('얼음 폭탄');

  const saved = await readSave(page);
  expect(saved.money).toBe(125);
  expect(saved.inventory.fish.crucian).toBe(2);

  await page.reload();
  await expect(page.locator('#moneyText')).toHaveText('125G');
  await expect(page.locator('#bagUsage')).toHaveText('3/9');
});

test('결정론적 낚시 입력에서 성공 결과가 저장된다', async ({ page }) => {
  await openDeterministicFishing(page, 0);
  await trackFishingState(page);
  await expect(page.locator('#fishingOverlay')).toBeHidden({ timeout: 12_000 });
  const saved = await readSave(page);
  expect(saved.stats.caught).toBe(1);
  expect(saved.codex.minnow).toMatchObject({count:1,unread:true});
  expect(Object.values(saved.inventory.fish).reduce((sum, count) => sum + count, 0)).toBe(1);
});

test('손상된 저장 데이터는 기본 상태로 복구되고 사용자에게 표시된다', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, '{broken'), SAVE_KEY);
  await page.goto('/prototype/v3/');
  await expect(page.locator('#toast')).toContainText('저장 데이터를 복구했습니다.');
  const status = await page.evaluate(() => window.FishingAquariumDebug.saveStatus());
  expect(status.recovered).toBe(true);
  expect(status.issues).toContain('parse failed');
  await expect(page.locator('#bagUsage')).toHaveText('0/9');
});

test('PC 화면 비율 변화에서 픽셀 렌더링과 플레이 영역을 유지한다', async ({ page }) => {
  await page.setViewportSize({width:1280,height:720});
  await openFreshGame(page);
  const first = await page.evaluate(() => ({viewport:window.FishingAquariumDebug.viewport(),smoothing:document.querySelector('#worldCanvas').getContext('2d').imageSmoothingEnabled}));
  expect(first.viewport).toMatchObject({width:1280,height:720});
  expect(first.smoothing).toBe(false);
  await page.setViewportSize({width:1600,height:1000});
  await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.viewport().width)).toBe(1152);
  await expect(page.locator('#worldCanvas')).toBeVisible();
});

test('Catch Bar에서 벗어난 생물은 실패 결과로 끝난다', async ({ page }) => {
  await openDeterministicFishing(page, .99);
  await expect(page.locator('#fishingOverlay')).toBeHidden({ timeout: 12_000 });
  const saved = await readSave(page);
  expect(saved.stats.caught).toBe(0);
  expect(Object.values(saved.inventory.fish).reduce((sum, count) => sum + count, 0)).toBe(0);
});

test('6.5단계 자산 탭, 검색, 시설 배치와 실내 타일 저장',async({page},info)=>{
  await page.goto('/editor/');
  await expect(page.getByRole('tab')).toHaveCount(9);
  page.on('dialog',dialog=>dialog.accept());
  await page.locator('#village6').click();
  const canvas=page.locator('#canvas');
  await page.locator('#showHit').uncheck();
  await page.locator('#showZones').uncheck();
  await page.getByRole('tab',{name:'시설'}).click();
  await expect(page.locator('#palette').getByRole('button',{name:'버스',exact:true}).locator('img')).toHaveJSProperty('complete',true);
  await page.screenshot({path:info.outputPath('editor-categories.png')});
  await page.locator('#assetSearch').fill('버스');
  await expect(page.locator('#palette button')).toHaveCount(2);
  const placeBus=page.locator('#palette').getByRole('button',{name:'버스',exact:true});
  await placeBus.click();
  await expect(placeBus).toHaveAttribute('aria-pressed','true');
  await canvas.click({position:{x:350,y:125}});
  await expect(page.locator('#properties p')).toHaveText(/^custom:/);
  await expect(page.locator('#properties').getByLabel('충돌 사용')).toBeChecked();
  await page.locator('#save').click();
  const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.village.objects.filter(o=>o.asset==='bus').length);
  expect(await count()).toBe(2);
  await page.locator('#undo').click();
  await page.locator('#save').click();
  expect(await count()).toBe(1);
  for(const [category,asset,inside] of [['바닥','모래'],['건물','작은 주택'],['가구','책상',true],['자연','꽃'],['수역','깊은 물'],['주민','브루노'],['수조','대형 수조',true]]){
    await page.locator('#scene').selectOption(inside?'aquarium':'village');
    await page.getByRole('tab',{name:category}).click();
    await expect(page.locator('#palette').getByRole('button',{name:asset,exact:true})).toBeVisible();
  }
  await expect(page.locator('#palette').getByRole('button',{name:'버스',exact:true})).toHaveCount(0);
  await page.getByRole('tab',{name:'바닥'}).click();
  await page.locator('#palette').getByRole('button',{name:'나무 바닥',exact:true}).click();
  await canvas.click({position:{x:350,y:180}});
  await page.locator('#save').click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.aquarium.tiles);
  expect(Object.values(await read())).toContain('wood');
  await page.reload();
  await expect(page.locator('#status')).toContainText('저장한 초안');
  expect(Object.values(await read())).toContain('wood');
});

test('6.5단계 정류장 접근과 차체·벤치 충돌 및 안내',async({page},info)=>{
  await page.addInitScript(()=>localStorage.setItem('fishingAquarium_village6',JSON.stringify({
    version:31,absoluteMinutes:540,scene:'village',player:{x:110,y:194,dir:'up'}
  })));
  await page.goto(VILLAGE6);
  await expect(page.locator('#interactionHint')).toContainText('버스정류장');
  expect(await page.evaluate(()=>{
    const stand=window.FishingAquariumDebug.canStand;
    return [stand(122,156),stand(242,165),stand(110,194)];
  })).toEqual([false,false,true]);
  await windowReady(page);
  await page.screenshot({path:info.outputPath('bus-stop.png')});
  await clickWorld(page,122,159);
  await expect(page.locator('#toast')).toContainText('현재 운행하는 노선이 없습니다');
});

async function windowReady(page){
  await page.evaluate(()=>Promise.all([window.FishingAquariumArt.ready,window.FishingAquariumMap.tilesReady]));
}

test('6.5단계 주민 4명의 방향별 애니메이션 프레임을 렌더링한다',async({page},info)=>{
  await page.goto(VILLAGE6);
  await windowReady(page);
  const distinct=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=217;canvas.height=282;canvas.id='residentPreview';
    const preview=canvas.getContext('2d');
    preview.imageSmoothingEnabled=false;preview.fillStyle='#314539';preview.fillRect(0,0,217,282);
    const sample=document.createElement('canvas');
    sample.width=48;sample.height=66;
    const ctx=sample.getContext('2d');ctx.imageSmoothingEnabled=false;
    const ids=['bruno','rohan','yotri','luka'],directions=['down','up','left','right'];
    const frames=ids.map((id,i)=>directions.map((direction,j)=>{
      let valid=true;
      const hashes=[0,125,250,375].map(now=>{
        ctx.clearRect(0,0,48,66);
        valid=window.FishingAquariumArt.character(ctx,24,41,direction,true,now,'npc-'+id)&&valid;
        return sample.toDataURL();
      });
      ctx.clearRect(0,0,48,66);
      window.FishingAquariumArt.character(ctx,24,41,direction,false,0,'npc-'+id);
      preview.drawImage(sample,8+i*52,8+j*68);
      return valid&&new Set(hashes).size===4;
    }));
    canvas.style='position:fixed;top:20px;left:20px;z-index:9999;width:434px;height:564px;image-rendering:pixelated';
    document.body.append(canvas);
    return frames.flat().filter(Boolean).length;
  });
  expect(distinct).toBe(16);
  await page.locator('#residentPreview').screenshot({path:info.outputPath('resident-directions.png')});
});

test('6.5단계 튜토리얼을 브루노 대화부터 낚시와 전시까지 진행한다',async({page})=>{
  test.setTimeout(60000);
  await page.addInitScript(()=>{
    Math.random=()=>0;
    const key='fishingAquarium_village6';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,absoluteMinutes:480,scene:'village',player:{x:341,y:758,dir:'up'}
    }));
  });
  await page.goto(VILLAGE6);
  await expect(page.locator('#questTitle')).toHaveText('다시 물이 흐르도록');
  await page.waitForFunction(()=>window.FishingAquariumDebug.camera().y>170);
  await clickWorld(page,341,726);
  await expect(page.locator('#modalContent')).toContainText('여과장치');
  await page.locator('#modalClose').click();
  await expect(page.locator('#questTitle')).toHaveText('첫 번째 생명');

  async function walk(axis,coordinate){
    const from=await page.evaluate(axis=>window.FishingAquariumDebug.player()[axis],axis);
    const sign=Math.sign(coordinate-from);
    if(!sign)return;
    const key=axis==='x'?(sign>0?'KeyD':'KeyA'):(sign>0?'KeyS':'KeyW');
    await page.keyboard.down(key);
    try{
      await page.waitForFunction(({axis,coordinate,sign})=>(window.FishingAquariumDebug.player()[axis]-coordinate)*sign>=0,{axis,coordinate,sign},{timeout:10000});
    }finally{await page.keyboard.up(key);}
  }
  await walk('x',475);
  await walk('y',479);
  await walk('x',878);
  const canvas=page.locator('#worldCanvas');
  await canvas.hover({position:{x:1000,y:360}});
  await page.mouse.down();
  await expect(page.locator('#castDepthHint')).toHaveText(/.+ · .+/);
  await page.mouse.up();
  await expect(page.locator('#fishingOverlay')).toBeVisible({timeout:6000});
  await trackFishingState(page);
  await expect(page.locator('#fishingOverlay')).toBeHidden();
  await expect(page.locator('#questTitle')).toHaveText('첫 번째 전시');
  await walk('x',544);
  await walk('y',319);
  await clickWorld(page,544,263);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('aquarium');
  await walk('x',300);
  await walk('y',471);
  await walk('x',356);
  await clickWorld(page,356,398);
  await page.locator('[data-position="0"]').click();
  await page.getByRole('button',{name:'선택 슬롯에서 전시'}).click();
  await page.locator('#modalClose').click();
  await expect(page.locator('#questTitle')).toHaveText('작은 재개장');
  await page.reload();
  await expect(page.locator('#questTitle')).toHaveText('작은 재개장');
});

for (const debug of [false,true]) {
  test('7.1단계 포획 HUD와 판정 렌더링이 같은 상태를 표시한다 '+(debug?'디버그':'일반'), async({page},info)=>{
    await page.addInitScript(()=>{
      const proto=CanvasRenderingContext2D.prototype;
      const arc=proto.arc, fillText=proto.fillText;
      window.fishingDrawing={};
      proto.arc=function(x,y,r,start,end,...rest){
        if(this.canvas.id==='fishingCanvas' && this.lineWidth===31){
          const snap=window.FishingAquariumDebug.fishingSnapshot();
          const trend=document.querySelector('#fishingOverlay').dataset.trend;
          window.fishingDrawing[trend]={
            start,end,r,color:this.strokeStyle,snap,
            width:parseFloat(document.querySelector('#catchFill').style.width)
          };
        }
        return arc.call(this,x,y,r,start,end,...rest);
      };
      proto.fillText=function(text,...args){
        if(this.canvas.id==='fishingCanvas'&&text.startsWith('판정 범위'))window.fishingDebugDrawn=true;
        return fillText.call(this,text,...args);
      };
    });
    await openDeterministicFishing(page, 0, debug?'?debugFishing=1':'');
    await expect.poll(()=>page.evaluate(()=>!!window.fishingDrawing.gain)).toBe(true);
    await page.screenshot({path:info.outputPath('catch-bar.png')});
    await page.mouse.down();
    try {
      await expect.poll(()=>page.evaluate(()=>!!window.fishingDrawing.loss)).toBe(true);
    } finally {
      await page.mouse.up();
    }
    const recorded=await page.evaluate(()=>({drawn:window.fishingDrawing,debug:!!window.fishingDebugDrawn}));
    expect(recorded.debug).toBe(debug);
    for(const [trend,inside,color,rate] of [['gain',true,'#abf2b4',19.2],['loss',false,'#f0cf70',-9.6]]){
      const shot=recorded.drawn[trend],{geometry,gauge,scoreRate}=shot.snap;
      expect(shot).toMatchObject({start:geometry.start,end:geometry.end,r:geometry.radius,color});
      expect(geometry.inside).toBe(inside);
      expect(shot.width).toBeCloseTo(gauge,4);
      expect(scoreRate).toBeCloseTo(rate,3);
    }
  });
}

test('7.2단계 물 타일이 모서리·수심 경계·좁은 물길을 연결한다',async({page})=>{
  await page.goto(VILLAGE6);
  const result=await page.evaluate(async()=>{
    await window.FishingAquariumWater.ready;
    const map=window.FishingAquariumMap;
    const canvas=document.createElement('canvas');
    canvas.width=192;canvas.height=160;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingEnabled=false;
    const fixture={width:192,height:160,tiles:{
      '1,0':'near','2,0':'near','3,0':'mid','4,0':'far',
      '1,1':'near','2,1':'near','3,1':'mid','4,1':'far',
      '2,2':'near','2,3':'near','3,3':'near','4,4':'near'
    }};
    const draw=time=>{
      ctx.clearRect(0,0,192,160);map.drawTiles(ctx,fixture,0,0,undefined,true,time);
      return canvas.toDataURL();
    };
    const still=draw(null),stable=draw(null)===still;
    const pixel=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
    const endpoints=[[95,45],[96,45],[127,45],[128,45]].map(([x,y])=>pixel(x,y));
    const centers=[[80,48],[112,48],[144,48]].map(([x,y])=>pixel(x,y));
    const shape=[[70,80],[80,80],[48,80],[144,144],[128,127],[0,0]].map(([x,y])=>pixel(x,y)[3]);
    const waterMotion=draw(0)!==draw(1380);
    const broad={width:4096,height:4096,tiles:{}};
    for(let y=0;y<128;y++)for(let x=0;x<128;x++)broad.tiles[x+','+y]='far';
    let count=0;
    const original=ctx.drawImage.bind(ctx);
    ctx.drawImage=(...args)=>{count++;return original(...args);};
    map.drawTiles(ctx,broad,3200,3200,undefined,true,0);
    return {stable,waterMotion,endpoints,centers,shape,count};
  });
  expect(result.stable).toBe(true);
  expect(result.waterMotion).toBe(true);
  expect(result.shape).toEqual([255,255,0,255,0,0]);
  expect(result.centers[0][1]).toBeGreaterThan(result.centers[1][1]);
  expect(result.centers[1][1]).toBeGreaterThan(result.centers[2][1]);
  for(const [a,b] of [[0,1],[2,3]])for(let i=0;i<3;i++){
    expect(Math.abs(result.endpoints[a][i]-result.endpoints[b][i])).toBeLessThan(12);
  }
  expect(result.count).toBeGreaterThanOrEqual(30);
  expect(result.count).toBeLessThanOrEqual(60);
});

test('7.2단계 수역 브러시 미리보기·지우기·실행 취소·JSON 왕복',async({page})=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  page.on('dialog',d=>d.accept());
  await page.locator('#newMap').click();
  await page.getByRole('tab',{name:'수역'}).click();
  const canvas=page.locator('#canvas');
  for(const [name,x] of [['얕은 물',260],['중간 수심',285],['깊은 물',310]]){
    const asset=page.locator('#palette').getByRole('button',{name,exact:true});
    await asset.locator('img').evaluate(img=>img.decode());
    await asset.click();
    await canvas.click({position:{x,y:150}});
  }
  await page.locator('#save').click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.village.tiles);
  const tiles=await read();
  expect(Object.values(tiles).sort()).toEqual(['far','mid','near']);
  await page.locator('#tileTool').selectOption('erase');
  await canvas.click({position:{x:285,y:150}});
  await page.locator('#save').click();
  expect(Object.values(await read()).sort()).toEqual(['far','near']);
  await page.locator('#undo').click();
  await page.locator('#save').click();
  expect(await read()).toEqual(tiles);
  await page.locator('#redo').click();
  await page.locator('#save').click();
  expect(Object.values(await read()).sort()).toEqual(['far','near']);
  await page.locator('#undo').click();
  const download=page.waitForEvent('download');
  await page.locator('#export').click();
  const file=await (await download).path();
  await page.locator('#newMap').click();
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#status')).toHaveText('JSON을 불러왔습니다.');
  await page.locator('#save').click();
  expect(await read()).toEqual(tiles);
});

for(const label of ['얕은 물','중간 수심','깊은 물']){
  test('7.2단계 새 마을 물가 충돌과 '+label+' 캐스팅',async({page})=>{
    await page.addInitScript(()=>{
      Math.random=()=>0;
      localStorage.setItem('fishingAquarium_village6',JSON.stringify({
        version:31,absoluteMinutes:480,weather:'sunny',scene:'village',player:{x:878,y:480,dir:'right'}
      }));
    });
    const start=new Date('2026-12-01T08:00:00Z');
    await page.clock.install({time:start});
    await page.clock.pauseAt(new Date(start.getTime()+1000));
    await page.goto(VILLAGE6);
    const stand=await page.evaluate(()=>{
      const debug=window.FishingAquariumDebug;
      return [debug.canStand(878,480),debug.canStand(944,480),debug.canStand(1008,480),debug.canStand(1072,480)];
    });
    expect(stand).toEqual([true,false,false,false]);
    await page.locator('#worldCanvas').hover({position:{x:1000,y:360}});
    await page.mouse.down();
    const hint=page.locator('#castDepthHint');
    for(let step=0;step<34&&!(await hint.textContent()).startsWith(label);step++){
      await page.clock.runFor(17);
    }
    await expect(hint).toContainText(label);
    await page.mouse.up();
    await expect(page.locator('#toast')).toContainText(label+'에 찌가 떨어졌습니다');
    await page.clock.runFor(3200);
    await expect(page.locator('#fishingOverlay')).toBeVisible({timeout:6000});
    expect(await page.evaluate(()=>window.FishingAquariumFishing.catchBarStyle.edgeTolerancePx)).toBe(4);
  });
}

const TERRAIN_DRAFT='/prototype/v3/?map=draft';
async function openCrossingMap(page,passages){
  await page.addInitScript(passages=>{
    const terrain={'4,2':'stone-wall','4,3':'stone-wall','2,6':'forest-edge'},tiles={};
    for(let y=0;y<12;y++){terrain['11,'+y]='cliff';tiles['6,'+y]='near';tiles['7,'+y]='far';}
    const objects=[
      {id:'spawn:player',x:112,y:176,w:24,h:32},
      {id:'npc:rohan',x:112,y:176,w:26,h:36,path:[{x:432,y:176}]}
    ];
    if(passages)objects.push(
      {id:'custom:test-bridge',asset:'bridge-wood',x:192,y:160,w:64,h:32,direction:'horizontal'},
      {id:'custom:test-stairs',asset:'cliff-stairs',x:352,y:160,w:32,h:32,direction:'horizontal'}
    );
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{
      village:{width:512,height:384,blank:true,tiles,terrain,objects},
      aquarium:{width:1472,height:864,objects:[]}
    }}));
  },passages);
  await page.goto(TERRAIN_DRAFT);
  await expect(page.locator('#worldCanvas')).toBeVisible();
  await page.waitForFunction(()=>window.FishingAquariumDebug?.player().x===112);
}

test('7.3단계 플레이어와 주민이 다리와 절벽 계단을 실제로 통과한다',async({page})=>{
  await openCrossingMap(page,true);
  expect(await page.evaluate(()=>{
    const stand=window.FishingAquariumDebug.canStand;
    return [stand(208,176),stand(368,176),stand(208,144),stand(368,144),stand(144,80),stand(80,208)];
  })).toEqual([true,true,false,false,false,false]);
  await page.keyboard.down('KeyD');
  try{
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.player().x),{timeout:4200}).toBeGreaterThan(410);
  }finally{await page.keyboard.up('KeyD');}
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.npcCanvasPosition('rohan').x),{timeout:12000}).toBeGreaterThan(400);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.village);
  expect(saved.tiles['6,5']).toBe('near');
  expect(saved.tiles['7,5']).toBe('far');
  expect(saved.terrain['11,5']).toBe('cliff');
});

test('7.3단계 통로가 없으면 키보드 이동과 주민 경로가 강에 막힌다',async({page})=>{
  await openCrossingMap(page,false);
  await page.keyboard.down('KeyD');
  try{
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.player().x)).toBeGreaterThan(160);
    await page.waitForTimeout(500);
    expect(await page.evaluate(()=>window.FishingAquariumDebug.player().x)).toBeLessThan(192);
  }finally{await page.keyboard.up('KeyD');}
  expect(await page.evaluate(()=>[208,368].every(x=>!window.FishingAquariumDebug.canStand(x,176)))).toBe(true);
  const npc=await page.evaluate(()=>window.FishingAquariumDebug.npcCanvasPosition('rohan').x);
  expect(npc).toBeLessThan(192);
});

async function gridCanvasPoint(page,x,y){
  return page.locator('#canvas').evaluate((el,[x,y])=>{
    const view=el.getContext('2d').getTransform();
    return {x:view.e+view.a*(x*32+16),y:view.f+view.d*(y*32+16)};
  },[x,y]);
}

test('7.3단계 지형 브러시·외곽 경고·통로 삭제와 JSON 왕복',async({page},info)=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  page.once('dialog',d=>d.accept());
  await page.locator('#traversalPreset').click();
  await page.getByRole('tab',{name:'지형 경계'}).click();
  await page.locator('#showHit').uncheck();await page.locator('#showZones').uncheck();
  await page.screenshot({path:info.outputPath('terrain-editor.png')});
  const palette=page.locator('#palette');
  const canvas=page.locator('#canvas');
  await palette.getByRole('button',{name:'바위 절벽'}).locator('img').evaluate(img=>img.decode());
  await palette.getByRole('button',{name:'바위 절벽'}).click();
  const start=await gridCanvasPoint(page,3,2);
  const corner=await gridCanvasPoint(page,6,2);
  const end=await gridCanvasPoint(page,6,4);
  const box=await canvas.boundingBox();
  await page.mouse.move(box.x+start.x,box.y+start.y);
  await page.mouse.down();
  await page.mouse.move(box.x+corner.x,box.y+corner.y,{steps:6});
  await page.mouse.move(box.x+end.x,box.y+end.y,{steps:5});
  await page.mouse.up();
  const read=async()=>{
    await page.locator('#save').click();
    return page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.village);
  };
  const painted=await read();
  for(const key of ['3,2','4,2','5,2','6,2','6,3','6,4'])expect(painted.terrain[key]).toBe('cliff');
  await page.locator('#tileTool').selectOption('erase');
  await canvas.click({position:corner});
  expect((await read()).terrain['6,2']).toBeUndefined();
  await page.locator('#undo').click();
  expect((await read()).terrain['6,2']).toBe('cliff');

  await page.locator('#borderKind').selectOption('forest-edge');
  const confirmation=page.waitForEvent('dialog');
  const border=page.locator('#makeBorder').click();
  const dialog=await confirmation;
  expect(dialog.message()).toContain('겹칩니다');
  await dialog.dismiss();await border;
  expect((await read()).terrain['0,0']).toBeUndefined();
  page.once('dialog',d=>d.accept());
  await page.locator('#makeBorder').click();
  const bordered=await read();
  expect(bordered.terrain['0,0']).toBe('forest-edge');
  expect(bordered.terrain['39,27']).toBe('forest-edge');
  expect([bordered.width,bordered.height]).toEqual([1280,896]);
  expect(bordered.objects).toEqual(painted.objects);
  await page.locator('#tileKind').selectOption('forest-edge');
  await page.locator('#tileTool').selectOption('erase');
  await canvas.click({position:await gridCanvasPoint(page,0,0)});
  expect((await read()).terrain['0,0']).toBeUndefined();
  await page.locator('#undo').click();
  await page.locator('#undo').click();
  expect((await read()).terrain['0,0']).toBeUndefined();
  await page.locator('#redo').click();
  expect((await read()).terrain['0,0']).toBe('forest-edge');
  await page.locator('#undo').click();

  await page.locator('#objects [data-object="custom:demo-bridge-wood"]').click();
  page.once('dialog',d=>d.accept());
  await page.locator('#delete').click();
  const removed=await read();
  expect(removed.objects.find(o=>o.id==='custom:demo-bridge-wood').removed).toBe(true);
  expect(removed.tiles).toEqual(painted.tiles);
  await page.locator('#fit').click();
  await palette.getByRole('button',{name:'나무다리'}).click();
  await page.locator('#passageWidth').selectOption('1');
  await canvas.click({position:await gridCanvasPoint(page,32,14)});
  await expect(page.locator('#status')).toContainText('양쪽 진입 지점에 연결');
  const edited=await read();
  expect(edited.objects.some(o=>o.asset==='bridge-wood'&&!o.removed)).toBe(true);
  const exported=page.waitForEvent('download');
  await page.locator('#export').click();
  const file=await (await exported).path();
  await page.reload();
  await expect(page.locator('#status')).toContainText('저장한 초안');
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#status')).toHaveText('JSON을 불러왔습니다.');
  expect(await read()).toEqual(edited);
});

test('7.3단계 아쿠아리움 충돌 자동 비례와 수동 유지 및 출입',async({page})=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  page.once('dialog',d=>d.accept());
  await page.locator('#village6').click();
  await page.locator('#objects [data-object="building:aquarium"]').click();
  const props=page.locator('#properties');
  const width=props.getByLabel('너비',{exact:true});
  const mode=props.getByLabel('충돌 크기 모드');
  const hitWidth=props.getByLabel('충돌 너비');
  const hitX=props.getByLabel('충돌 X');
  await expect(mode).toHaveValue('auto');
  await width.fill('472');await width.press('Tab');
  await expect(hitWidth).toHaveValue('456');
  await expect(hitX).toHaveValue('8');
  await mode.selectOption('manual');
  await expect(hitWidth).toHaveValue('456');
  await width.fill('430');await width.press('Tab');
  await expect(hitWidth).toHaveValue('456');
  await hitWidth.fill('404');await hitWidth.press('Tab');
  await page.locator('#save').click();
  await page.evaluate(()=>localStorage.setItem('fishingAquarium_mapPlay_v1',JSON.stringify({
    version:31,absoluteMinutes:540,scene:'village',player:{x:641,y:316,dir:'up'}
  })));
  await page.goto(TERRAIN_DRAFT);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.canStand(641,315))).toBe(true);
  expect(await page.evaluate(()=>window.FishingAquariumDebug.canStand(641,246))).toBe(false);
  await clickWorld(page,641,259);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('aquarium');
  await clickWorld(page,176,728);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
  expect(await page.evaluate(()=>window.FishingAquariumDebug.player().x)).toBeCloseTo(641,0);
});

test('7.3단계 세로 돌다리에서 이동하고 옆으로 물에 진입할 수 없다',async({page})=>{
  await page.addInitScript(()=>{
    const tiles={};
    for(let x=0;x<16;x++){tiles[x+',4']='near';tiles[x+',5']='mid';}
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{
      village:{width:512,height:384,blank:true,tiles,objects:[
        {id:'spawn:player',x:240,y:80,w:24,h:32},
        {id:'custom:vertical',asset:'bridge-stone',x:224,y:128,w:32,h:64,direction:'vertical'}
      ]},aquarium:{width:1472,height:864,objects:[]}
    }}));
  });
  await page.goto(TERRAIN_DRAFT);
  await page.keyboard.down('KeyS');
  try{
    await page.waitForFunction(()=>window.FishingAquariumDebug?.player().y>144);
  }finally{await page.keyboard.up('KeyS');}
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(320);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(()=>window.FishingAquariumDebug.player().x)).toBeLessThan(256);
  await page.keyboard.down('KeyS');
  try{
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.player().y)).toBeGreaterThan(225);
  }finally{await page.keyboard.up('KeyS');}
});

test('7.3단계 막힌 진입로와 겹친 통로를 비활성화한다',async({page})=>{
  await page.goto(VILLAGE6);
  const result=await page.evaluate(()=>{
    const traversal=window.FishingAquariumTraversal;
    const bridge={id:'custom:a',asset:'bridge-wood',direction:'horizontal',x:96,y:96,w:64,h:32};
    const map={width:512,height:384,tiles:{'3,3':'near','4,3':'far'}};
    const open=traversal.compile(map,[bridge]);
    const blocked=traversal.compile(map,[bridge],{occupied:x=>x===5});
    const overlap=traversal.compile(map,[bridge,{...bridge,id:'custom:b'}]);
    const removed=traversal.compile(map,[]);
    return {open:open.crossings.size,blocked:blocked.errors.has(bridge.id),waterRestored:blocked.blocked(3,3),
      overlap:overlap.errors.size,leavesSide:open.canStep(3,3,3,4),
      bankWhenOpen:open.blocked(2,3),bankWhenClosed:removed.blocked(2,3)};
  });
  expect(result).toEqual({open:2,blocked:true,waterRestored:true,overlap:2,leavesSide:false,bankWhenOpen:false,bankWhenClosed:true});
});

const RIVER='/prototype/v3/?map=river';
const RIVER_SAVE='fishingAquarium_riverVillage';

test('7.4단계 물길이 호수로 이어지고 모든 시설을 걸어서 접근할 수 있다',async({page})=>{
  await page.goto(RIVER);
  await page.waitForFunction(()=>window.FishingAquariumDebug?.viewport().scene==='village');
  const layout=await page.evaluate(async()=>{
    const {scenes:{village}}=await window.FishingAquariumMap.fetchRiverVillage();
    const terrain=window.FishingAquariumTraversal;
    const grid=terrain.compile(village,village.objects);
    const {canStand}=window.FishingAquariumDebug;
    const flood=(start,open,step=()=>true)=>{
      const seen=new Set([start.join(',')]),queue=[start];
      for(const [x,y] of queue)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=x+dx,b=y+dy,key=[a,b].join(',');
        if(!seen.has(key)&&open(a,b)&&step(x,y,a,b)){seen.add(key);queue.push([a,b]);}
      }
      return seen;
    };
    const water=flood([19,0],(x,y)=>['near','mid','far'].includes(village.tiles[x+','+y]));
    const walk=flood([17,16],(x,y)=>canStand(x*32+16,y*32+16),grid.canStep);
    const doors=village.objects.filter(o=>o.room||o.id==='building:shop'||o.id==='building:aquarium');
    return {lake:water.has('45,32'),depths:[...new Set([...water].map(key=>village.tiles[key]))].sort(),
      errors:[...grid.errors],lanes:[11,12,13].map(y=>canStand(26*32+16,y*32+16)),
      threeLanes:[21,22,23].map(y=>canStand(34*32+16,y*32+16)),
      doors:doors.filter(o=>!walk.has([Math.floor((o.x+o.w/2)/32),Math.floor((o.y+o.h+38)/32)].join(','))).map(o=>o.id),
      outlook:walk.has('50,5'), lateral:grid.canStep(25,11,25,12)};
  });
  expect(layout).toEqual({lake:true,depths:['far','mid','near'],errors:[],lanes:[true,true,false],threeLanes:[true,true,true],doors:[],outlook:true,lateral:true});
});

test('7.4단계 주민이 실제로 시장 다리와 전망대 계단을 이용한다',async({page})=>{
  await page.goto(RIVER);
  await page.waitForFunction(()=>window.FishingAquariumDebug?.viewport().scene==='village');
  const position=id=>page.evaluate(id=>{
    const debug=window.FishingAquariumDebug;
    const p=debug.npcCanvasPosition(id),c=debug.camera(),v=debug.viewport();
    const canvas=document.querySelector('#worldCanvas').getBoundingClientRect();
    return {x:p.x*v.width/canvas.width+c.x,y:p.y*v.height/canvas.height+c.y};
  },id);
  await Promise.all([
    expect.poll(async()=>(await position('rohan')).x,{timeout:12000}).toBeGreaterThan(29*32),
    expect.poll(async()=>(await position('yotri')).y,{timeout:12000}).toBeLessThan(7*32)
  ]);
});

test('7.4단계 다리 위에서 물을 향해 낚시하고 아쿠아리움 출입과 저장을 유지한다',async({page})=>{
  await page.addInitScript(key=>{
    Math.random=()=>0;
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,absoluteMinutes:480,weather:'sunny',scene:'village',player:{x:848,y:368,dir:'down'}
    }));
  },RIVER_SAVE);
  const start=new Date('2026-12-01T08:00:00Z');
  await page.clock.install({time:start});
  await page.clock.pauseAt(new Date(start.getTime()+1000));
  await page.goto(RIVER);
  await page.waitForFunction(()=>window.FishingAquariumDebug?.player().x===848);
  const canvas=page.locator('#worldCanvas');
  await canvas.hover({position:{x:100,y:550}});
  await page.mouse.down();
  const hint=page.locator('#castDepthHint');
  for(let i=0;i<5&&!(await hint.textContent()).includes(' · ');i++)await page.clock.runFor(17);
  await expect(hint).toHaveText(/.+ · .+/);
  await page.mouse.up();
  await expect(page.locator('#toast')).toContainText('찌가 떨어졌습니다');
  await page.clock.resume();
  await expect(page.locator('#fishingOverlay')).toBeVisible({timeout:6000});
  await trackFishingState(page);
  await expect(page.locator('#fishingOverlay')).toBeHidden({timeout:12000});
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).stats.caught,RIVER_SAVE)).toBe(1);
  const next=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RIVER_SAVE);
  next.player={x:1366,y:600,dir:'up'};
  const reopened=await page.context().newPage();
  await reopened.addInitScript(({key,next})=>localStorage.setItem(key,JSON.stringify(next)),{key:RIVER_SAVE,next});
  await reopened.goto(RIVER);
  await reopened.waitForFunction(()=>window.FishingAquariumDebug?.camera().x>690);
  await clickWorld(reopened,1366,540);
  await expect.poll(()=>reopened.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('aquarium');
  await clickWorld(reopened,176,728);
  await expect.poll(()=>reopened.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
  expect(await reopened.evaluate(key=>JSON.parse(localStorage.getItem(key)).stats.caught,RIVER_SAVE)).toBe(1);
});

test('7.4단계 별도 JSON을 에디터에서 편집하고 내보낸다',async({page})=>{
  await page.goto('/editor/');
  await expect(page.locator('#status')).toContainText('기준 맵을 열었습니다');
  page.once('dialog',d=>d.accept());
  await page.locator('#riverPreset').click();
  await expect(page.locator('#status')).toContainText('굽이물 마을 프리셋을 열었습니다');
  await expect(page.locator('#cols')).toHaveValue('64');
  await page.getByRole('tab',{name:'지형 경계'}).click();
  await expect(page.locator('#passageWidth')).toHaveValue('2');
  await page.locator('#objects [data-object="custom:lake-bridge"]').click();
  page.once('dialog',d=>d.accept());
  await page.locator('#delete').click();
  await page.locator('#fit').click();
  await page.locator('#palette').getByRole('button',{name:'돌다리',exact:true}).click();
  await page.locator('#passageWidth').selectOption('3');
  await page.locator('#canvas').click({position:await gridCanvasPoint(page,34,21)});
  await expect(page.locator('#status')).toContainText('양쪽 진입 지점에 연결');
  await page.locator('#draftName').fill('river-test');
  await page.locator('#save').click();
  const download=page.waitForEvent('download');
  await page.locator('#export').click();
  const file=await (await download).path();
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#status')).toHaveText('JSON을 불러왔습니다.');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1:river-test')));
  expect(saved.scenes.village.objects.some(o=>o.asset==='bridge-stone'&&!o.removed&&o.h===96)).toBe(true);
  expect(saved.scenes.village.tiles['34,21']).toBe('mid');
});

test('7.4.5 캐릭터 모든 방향과 프레임이 축소되고 발과 그림자가 맞는다',async({page})=>{
  await page.goto(RIVER);
  await page.waitForFunction(()=>window.FishingAquariumDebug?.viewport().scene==='village');
  const sizes=await page.evaluate(async()=>{
    const art=window.FishingAquariumArt;
    await art.ready;
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.imageSmoothingEnabled=false;
    let sprite,shadow;
    ctx.drawImage=(image,sx,sy,sw,sh,x,y,w,h)=>{sprite={sw,sh,x,y,w,h,smoothing:ctx.imageSmoothingEnabled};};
    ctx.ellipse=(x,y)=>{shadow={x,y};};
    const valid=[];
    for(const id of ['player','npc-bruno','npc-rohan','npc-yotri','npc-luka']){
      for(const [row,direction] of ['down','left','right','up'].entries())for(const [index,now] of [0,125,250,375].entries()){
        const didDraw=art.character(ctx,100,100,direction,true,now,id);
        const [w,h,foot]=id==='player'?[52,62,row===1||row===2?35:36]:[40,55,index===1?43:44];
        valid.push(didDraw&&sprite.w===w&&sprite.h===h&&!sprite.smoothing&&shadow.x===100&&
          sprite.y+Math.round(h*foot/sprite.sh)===shadow.y);
      }
    }
    return {total:valid.length,valid:valid.filter(Boolean).length};
  });
  expect(sizes).toEqual({total:80,valid:80});
});

test('7.4.5 게임 HUD 100·125·150%와 저장 복원 및 겹침 방지',async({page})=>{
  await page.goto(RIVER);
  const control=page.getByLabel('HUD 배율');
  await expect(control).toHaveValue('1');
  await page.waitForFunction(()=>window.FishingAquariumDebug?.viewport().scene==='village');
  const snapshot=()=>page.evaluate(()=>{
    const rect=id=>document.querySelector(id).getBoundingClientRect().toJSON();
    return {right:rect('.hud-right'),quest:rect('#questCard'),bag:rect('#bagHud'),shell:rect('#gameShell'),
      time:parseFloat(getComputedStyle(document.querySelector('#timeText')).fontSize),
      world:window.FishingAquariumDebug.viewport(),
      collision:window.FishingAquariumDebug.canStand(848,368),
      smoothing:document.querySelector('#worldCanvas').getContext('2d').imageSmoothingEnabled};
  });
  for(const viewport of [{width:1440,height:900},{width:1024,height:600},{width:700,height:480}]){
    await page.setViewportSize(viewport);
    // Chromium dispatches resize asynchronously. Snapshot the new game
    // viewport before comparing whether HUD scale changes its dimensions.
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().width))
      .toBe(Math.round(720*viewport.width/viewport.height));
    await control.selectOption('1');
    const original=await snapshot();
    for(const scale of [1,1.25,1.5]){
      await control.selectOption(String(scale));
      const actual=await snapshot();
      expect(actual.time).toBeCloseTo(original.time*scale,1);
      expect(actual.right.left).toBeGreaterThanOrEqual(actual.quest.right+8);
      expect(actual.right.right).toBeLessThan(actual.shell.right);
      expect(actual.right.bottom).toBeLessThan(actual.bag.top);
      expect(actual.world).toEqual(original.world);
      expect(actual.collision).toBe(original.collision);
      expect(actual.smoothing).toBe(false);
    }
  }
  await page.reload();
  await expect(control).toHaveValue('1.5');
  await expect(page.locator('#locationText')).toHaveText('굽이물 마을');
  await expect(page.locator('#moneyText')).toHaveText('0G');
});

test('가방 드래그, 스택 분리와 합치기, 장비 교체 및 반복 저장', async ({page},testInfo) => {
  await page.addInitScript(key=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,inventory:{capacity:9,fish:{minnow:5},items:{iceBomb:2}},
      equipment:{rod:'basic',ownedRods:{basic:1,wide:1}},aquarium:{displayed:{carp:2}}
    }));
  },SAVE_KEY);
  await page.goto('/prototype/v3/');
  const slot=index=>page.locator(`[data-position="${index}"]`);
  const action=name=>page.locator(`[data-bag-action="${name}"]`);
  await page.locator('[data-panel="inventory"]').click();
  await slot(0).dragTo(slot(3));
  await expect(slot(3)).toHaveAccessibleName(/피라미 ×5/);
  await slot(3).click();
  await action('split').click();
  await expect(slot(0)).toHaveAccessibleName(/피라미 ×2/);
  await slot(0).dragTo(slot(3));
  await expect(slot(3)).toHaveAccessibleName(/피라미 ×5/);
  await slot(1).dragTo(slot(3));
  await expect(slot(1)).toHaveAccessibleName(/피라미 ×5/);
  await slot(2).dragTo(slot('rod'));
  await expect(slot('rod')).toHaveAccessibleName(/와이드/);
  await expect(slot(2)).toHaveAccessibleName(/기본 낚싯대/);
  await slot('bobber').click();
  await action('unequip').click();
  await expect(slot('bobber')).toHaveAccessibleName(/비어 있음/);
  await expect(slot(0)).toHaveAccessibleName(/기본 찌/);
  await page.screenshot({path:testInfo.outputPath('inventory-equipment.png')});
  await page.setViewportSize({width:760,height:480});
  await expect(slot('rod')).toBeInViewport();
  await expect(action('sort')).toBeInViewport();
  await page.keyboard.press('Escape');
  for(let repeat=0;repeat<2;repeat++){
    await page.reload();
    await page.locator('[data-panel="equipment"]').click();
    await expect(slot('rod')).toHaveAccessibleName(/와이드/);
    await expect(slot('bobber')).toHaveAccessibleName(/비어 있음/);
    await page.keyboard.press('Escape');
    const save=await readSave(page);
    expect(save.inventory.fish).toEqual({minnow:5});
    expect(save.inventory.items.iceBomb).toBe(2);
    expect(save.equipment.ownedRods).toEqual({basic:1,wide:1});
    expect(save.aquarium.displayed).toEqual({carp:2});
  }
});

for(const action of ['discard','release']){
  test(`가득 찬 가방에서 포획 보류를 저장하고 ${action==='discard'?'귀한 스택 교체':'생물 놓아주기'}를 처리한다`,async ({page},testInfo)=>{
    const slots=['loach','goldfish','crucian','snail','waterBug','frog','carp','shrimp','divingBeetle']
      .map((id,i)=>({kind:'fish',id,q:2,locked:i===0}));
    await openDeterministicFishing(page,0,'',{inventory:{capacity:9,slots},story:{stage:1,firstTankRepaired:true}});
    await trackFishingState(page);
    const dialog=page.locator('#modalContent');
    await expect(dialog).toContainText('포획 보류');
    await page.locator('[data-panel="equipment"]').evaluate(button=>button.click());
    await expect(dialog).toContainText('포획 보류');
    await expect(page.locator('.shop-workspace')).toHaveCount(0);
    const held=await readSave(page);
    expect(held.pendingCatch.id).toBe('minnow');
    expect(held.stats.caught).toBe(0);
    await page.reload();
    await expect(dialog).toContainText('포획 보류');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    const start=await page.evaluate(()=>window.FishingAquariumDebug.player());
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyD');
    expect(await page.evaluate(()=>window.FishingAquariumDebug.player())).toEqual(start);
    await page.locator('[data-position="0"]').click();
    await expect(page.locator('[data-bag-action="discard"]')).toBeDisabled();
    await page.locator('[data-position="rod"]').click();
    await expect(page.locator('[data-bag-action="discard"]')).toBeDisabled();
    await page.locator('[data-position="1"]').click();
    if(action==='discard'){
      await page.screenshot({path:testInfo.outputPath('pending-catch.png')});
      const prompts=[];
      const answer=prompt=>{prompts.push(prompt.message());return prompts.length===2?prompt.dismiss():prompt.accept();};
      page.on('dialog',answer);
      await page.locator('[data-bag-action="discard"]').click();
      page.off('dialog',answer);
      expect(prompts).toHaveLength(2);
      expect(prompts[0]).toContain('금붕어 ×2');
      expect((await readSave(page)).pendingCatch.id).toBe('minnow');
      page.on('dialog',prompt=>prompt.accept());
    }
    await page.locator(`[data-bag-action="${action}"]`).click();
    await expect(page.locator('#modalLayer')).toBeHidden();
    await page.reload();
    await expect(page.locator('#modalLayer')).toBeHidden();
    const saved=await readSave(page);
    const kept=action==='discard';
    expect(saved.pendingCatch).toBeNull();
    expect(saved.inventory.fish.goldfish||0).toBe(kept?0:2);
    expect(saved.inventory.fish.loach).toBe(2);
    expect(saved.stats.caught).toBe(kept?1:0);
    expect(saved.codex.minnow?.count||0).toBe(kept?1:0);
    expect(saved.codex.minnow?.unread).toBe(kept?true:undefined);
    expect(saved.story.stage).toBe(kept?2:1);
  });
}

async function openStockedShop(page,slots){
  await page.addInitScript(({key,slots})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,scene:'shop',player:{x:544,y:320,dir:'up'},money:500,
      inventory:{capacity:slots.length,slots},aquarium:{displayed:{minnow:4}}
    }));
  },{key:SAVE_KEY,slots});
  await page.goto('/prototype/v3/');
  await page.locator('#worldCanvas').click({position:{x:544,y:256}});
  const shop=page.locator('.shop-workspace');
  await expect(shop).toBeVisible();
  return shop;
}
const shopStack=(kind,id,q=1,locked=false)=>({kind,id,q,locked});

test('상점 검색·필터·정렬, 낚싯대 비교와 수량 구매가 수동 가방 위치를 유지한다',async({page},testInfo)=>{
  const shop=await openStockedShop(page,[null,shopStack('fish','minnow',2),null,null,shopStack('item','wideBait',2),null,null,null,null]);
  const action=name=>shop.locator(`[data-shop="${name}"]`);
  const wide=action('product').filter({hasText:'선택'}).and(shop.locator('[data-id="wide"]'));
  await page.screenshot({path:testInfo.outputPath('shop-overview.png')});
  const search=shop.getByLabel('이름 검색');
  await search.pressSequentially('wideWasd');
  await expect(search).toHaveValue('wideWasd');
  await expect(shop).toContainText('표시할 항목이 없습니다.');
  await search.fill('낚싯대');
  await expect(action('product')).toHaveCount(1);
  await wide.click();
  await expect(shop.locator('.shop-compare')).toContainText('기본 낚싯대 100%');
  await expect(shop.locator('.shop-compare')).toContainText('와이드 낚싯대 150%');
  await page.screenshot({path:testInfo.outputPath('rod-comparison.png')});
  await action('buy').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect.poll(async()=>(await readSave(page)).money).toBe(250);
  await expect(shop.locator('[data-position="0"]')).toContainText('NEW');
  expect((await readSave(page)).equipment.rod).toBe('basic');
  await shop.locator('[data-position="0"]').dragTo(shop.locator('[data-position="rod"]'));
  expect((await readSave(page)).equipment.rod).toBe('wide');
  await search.fill('');
  await shop.getByLabel('분류').selectOption('bait');
  await shop.getByLabel('정렬').selectOption('name');
  await expect(action('product')).toHaveCount(2);
  const koreanOrder=['와이드 미끼','호기심 미끼'].sort((a,b)=>a.localeCompare(b,'ko'));
  await expect(shop.locator('.shop-product strong')).toHaveText(koreanOrder);
  await action('product').and(shop.locator('[data-id="wideBait"]')).click();
  await shop.getByLabel('구매 수량').fill('3');
  await expect(shop).toContainText('구매 후 241G');
  await page.screenshot({path:testInfo.outputPath('shop-purchase.png')});
  const buy=action('buy');
  await buy.evaluate(button=>{button.click();button.click();});
  await expect(shop.locator('.shop-gold')).toHaveText('보유 골드 241G');
  await page.reload();
  await page.locator('#worldCanvas').click({position:{x:544,y:256}});
  await expect(shop.locator('[data-position="4"]')).toContainText('NEW');
  expect((await readSave(page)).inventory.slots[1].id).toBe('minnow');
  expect((await readSave(page)).inventory.slots[4].q).toBe(5);
  await shop.locator('[data-position="4"]').click();
  await shop.getByRole('button',{name:'NEW 확인'}).click();
  await expect(shop.locator('[data-position="4"]')).not.toContainText('NEW');
  await page.reload();
  expect((await readSave(page)).shopNew).toEqual(['wide']);
});

test('가방 만석 구매 거절, 판매 확인 취소와 일괄 판매가 잠긴 슬롯을 보존한다',async({page},testInfo)=>{
  const shop=await openStockedShop(page,[shopStack('fish','minnow',2,true),shopStack('fish','minnow',3),
    shopStack('fish','carp',2),shopStack('item','wideBait',1)]);
  const action=name=>shop.locator(`[data-shop="${name}"]`);
  await shop.locator('[data-shop="product"][data-id="wide"]').click();
  await expect(shop).toContainText('가방 만석');
  await expect(action('buy')).toBeDisabled();
  await shop.locator('[data-position="1"]').click();
  await shop.locator('[data-bag-action="offerSale"]').click();
  await expect(action('selectSale').and(shop.locator('[data-index="0"]'))).toBeDisabled();
  await expect(action('selectSale').and(shop.locator('[data-index="3"]'))).toBeDisabled();
  await expect(shop.locator('[data-bag-action="offerSale"]')).toBeEnabled();
  await page.screenshot({path:testInfo.outputPath('shop-sale.png')});
  await action('reviewSale').click();
  await expect(shop.locator('dialog')).toContainText('10G');
  await page.keyboard.press('Escape');
  await expect(shop.locator('dialog')).toBeHidden();
  await expect(shop.locator('.shop-gold')).toHaveText('보유 골드 500G');
  await action('selectSale').and(shop.locator('[data-index="2"]')).click();
  await shop.getByLabel('슬롯 3 판매 수량').fill('2');
  await action('reviewSale').click();
  await expect(shop.locator('dialog')).toContainText('60G');
  await action('cancel').click();
  await action('reviewAll').click();
  const confirmation=shop.locator('dialog');
  await expect(confirmation).toContainText('80G');
  await expect(confirmation).not.toContainText('슬롯 1');
  await page.screenshot({path:testInfo.outputPath('shop-bulk-sale.png')});
  await action('confirm').evaluate(button=>{button.click();button.click();});
  await expect(shop.locator('.shop-gold')).toHaveText('보유 골드 580G');
  await page.reload();
  const saved=await readSave(page);
  expect(saved.money).toBe(580);
  expect(saved.inventory.fish).toEqual({minnow:2});
  expect(saved.inventory.items.wideBait).toBe(1);
  expect(saved.aquarium.displayed).toEqual({minnow:4});
  expect(saved.equipment.rod).toBe('basic');
});

test('작은 창에서 상점에 접근하고 저장 오류가 나면 구매를 되돌린다',async({page})=>{
  const shop=await openStockedShop(page,[null,null,null,null,null,null,null,null,null]);
  await page.setViewportSize({width:760,height:480});
  const product=shop.locator('[data-shop="product"][data-id="iceBomb"]');
  await product.click();
  await page.evaluate(key=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===key)throw new DOMException('Test quota','QuotaExceededError');
      return write.call(this,name,value);
    };
  },SAVE_KEY);
  await shop.locator('[data-shop="buy"]').click();
  await expect(shop.locator('.shop-message')).toContainText('저장에 실패');
  await expect(shop.locator('.shop-gold')).toHaveText('보유 골드 500G');
  await expect(shop.locator('[data-position="0"]')).toHaveAccessibleName(/비어 있음/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modalLayer')).toBeHidden();
});

async function clickTankFixture(page,x=520,y=360){
  await page.waitForFunction(()=>window.FishingAquariumDebug.camera().y>100);
  await clickWorld(page,x,y);
}

async function openTankFixture(page,{slots,displayed={},capacity=10,placed=[]}){
  await page.addInitScript(({key,slots,displayed,capacity,placed})=>{
    Math.random=()=>0;
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,scene:'aquarium',player:{x:520,y:465,dir:'up'},absoluteMinutes:540,
      inventory:{capacity:slots.length,slots},story:{firstTankRepaired:true,stage:2},
      aquarium:{displayed,mainTankCapacity:capacity,ticketPrice:5},placed
    }));
  },{key:SAVE_KEY,slots,displayed,capacity,placed});
  await page.goto('/prototype/v3/');
  await page.evaluate(()=>window.FishingAquariumArt.ready);
  await clickTankFixture(page);
  await expect(page.locator('.tank-workspace')).toBeVisible();
}

test('가방과 메인 수조에서 드래그하고 키보드로 명시적 수량을 전시한다',async({page},testInfo)=>{
  await openTankFixture(page,{slots:[shopStack('fish','minnow',5),null,shopStack('fish','carp',2),null,null,null,null,null,null]});
  const bag=i=>page.locator(`[data-position="${i}"]`);
  const fish=page.locator('[data-tank-fish="minnow"]');
  const water=page.locator('[data-tank-drop]');
  const display=page.getByRole('button',{name:'선택 슬롯에서 전시'});
  await page.screenshot({path:testInfo.outputPath('tank-and-bag.png')});
  await bag(0).dragTo(water);
  await expect(fish).toContainText('×1');
  expect((await readSave(page)).inventory.slots[0].q).toBe(4);
  await page.screenshot({path:testInfo.outputPath('fish-displayed.png')});
  await page.reload();
  await clickTankFixture(page);
  await expect(fish).toContainText('×1');
  await bag(0).focus();
  await page.keyboard.press('Enter');
  await page.getByLabel('이동 수량').fill('2');
  await display.focus();
  await page.keyboard.press('Enter');
  await expect(fish).toContainText('×3');
  expect((await readSave(page)).inventory.slots[0].q).toBe(2);
  await expect(display).toBeDisabled();
  await fish.dragTo(bag(2));
  await expect(page.locator('.tank-message')).toContainText('같은 생물');
  await fish.dragTo(bag(0));
  await expect(fish).toContainText('×2');
  await fish.dragTo(bag(1));
  await expect(bag(1)).toHaveAccessibleName(/피라미 ×1/);
  expect((await readSave(page)).inventory.slots[0].q).toBe(3);
  await page.screenshot({path:testInfo.outputPath('fish-recovered.png')});
  await page.keyboard.press('Escape');
  await page.waitForTimeout(3300);
  await page.locator('[data-panel="aquarium"]').click();
  await expect(page.locator('#modalContent')).toContainText('방문 1명');
  await expect(page.locator('#modalContent')).toContainText('정산 대기 5G');
  await page.reload();
  await clickTankFixture(page);
  await expect(fish).toContainText('×1');
  await expect(bag(1)).toHaveAccessibleName(/피라미 ×1/);
});

test('만석과 잠금, 취소된 드래그가 생물을 보존한다',async({page},testInfo)=>{
  await openTankFixture(page,{slots:[shopStack('fish','minnow',2,true),shopStack('fish','carp',2)],
    displayed:{crucian:2},capacity:2});
  const bag=i=>page.locator(`[data-position="${i}"]`);
  const water=page.locator('[data-tank-drop]');
  const fish=page.locator('[data-tank-fish="crucian"]');
  const message=page.locator('.tank-message');
  await bag(0).dragTo(water);
  await expect(message).toContainText('잠긴 스택');
  await page.screenshot({path:testInfo.outputPath('locked-and-full.png')});
  await bag(1).dragTo(water);
  await expect(message).toContainText('수조의 빈 자리');
  await fish.click();
  await expect(page.getByRole('button',{name:'가방으로 회수'})).toBeDisabled();
  await expect(page.locator('[data-tank-controls]')).toContainText('가방의 빈 자리');
  const before=await readSave(page);
  await bag(1).dispatchEvent('dragstart',{dataTransfer:await page.evaluateHandle(()=>new DataTransfer())});
  await page.keyboard.press('Escape');
  await clickTankFixture(page);
  await water.dispatchEvent('drop',{dataTransfer:await page.evaluateHandle(()=>new DataTransfer())});
  expect((await readSave(page)).aquarium.displayed).toEqual(before.aquarium.displayed);
  await page.keyboard.press('Escape');
  await page.reload();
  await clickTankFixture(page);
  await expect(fish).toContainText('×2');
  expect((await readSave(page)).inventory.fish).toEqual({minnow:2,carp:2});
});

test('소형 수조 저장 실패는 양쪽을 보존하고 회수한 생물은 상점에서 한 번 판매된다',async({page})=>{
  await openTankFixture(page,{slots:[null,null,null],displayed:{carp:2},
    placed:[{uid:'small-a',type:'smallTank',tx:16,ty:16,rot:0,fish:{minnow:2}},{uid:'small-b',type:'smallTank',tx:19,ty:16,rot:0,fish:{carp:1}}]});
  await page.keyboard.press('Escape');
  await clickTankFixture(page,535,527);
  await expect(page.locator('.tank-panel')).toContainText('소형 수조');
  const fish=page.locator('[data-tank-fish="minnow"]');
  const slot=page.locator('[data-position="0"]');
  await page.evaluate(key=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===key)throw new DOMException('Test quota','QuotaExceededError');
      return write.call(this,name,value);
    };
  },SAVE_KEY);
  await fish.dragTo(slot);
  await expect(page.locator('.tank-message')).toContainText('저장에 실패');
  await expect(fish).toContainText('×2');
  await expect(slot).toHaveAccessibleName(/비어 있음/);
  await page.reload();
  await clickTankFixture(page,535,527);
  await fish.dragTo(slot);
  await expect(fish).toContainText('×1');
  await expect(slot).toContainText('×1');
  const saved=await readSave(page);
  expect(saved.placed.find(item=>item.uid==='small-a').fish).toEqual({minnow:1});
  expect(saved.placed.find(item=>item.uid==='small-b').fish).toEqual({carp:1});
  expect(saved.aquarium.displayed).toEqual({carp:2});
  await page.addInitScript(key=>{
    const state=JSON.parse(localStorage.getItem(key));
    state.scene='shop';state.player={x:544,y:320,dir:'up'};
    localStorage.setItem(key,JSON.stringify(state));
  },SAVE_KEY);
  await page.reload();
  await clickWorld(page,544,256);
  await page.getByRole('button',{name:'생물 판매'}).click();
  await page.getByRole('button',{name:'전체 판매'}).click();
  await page.getByRole('button',{name:'판매 확정'}).click();
  const sold=await readSave(page);
  expect(sold.money).toBe(10);
  expect(sold.inventory.fish).toEqual({});
  expect(sold.placed.find(item=>item.uid==='small-a').fish).toEqual({minnow:1});
});

async function openPoster(page,ids){
  await page.addInitScript(({key,ids})=>{
    if(localStorage.getItem(key))return;
    const codex=Object.fromEntries(ids.map((id,index)=>[id,{
      count:index+1,minSize:6,maxSize:19.2,firstLocation:'연못 마을',
      ...(['minnow','goldfish'].includes(id)?{unread:true}:{})
    }]));
    localStorage.setItem(key,JSON.stringify({version:31,money:77,inventory:{fish:{minnow:2}},aquarium:{displayed:{carp:2}},codex}));
  },{key:SAVE_KEY,ids});
  await page.goto('/prototype/v3/');
  await page.locator('[data-panel="codex"]').click();
  return page.locator('.codex-workspace');
}
const posterIds=['minnow','loach','crucian','snail','waterBug','frog','carp','shrimp','divingBeetle','goldfish','salamander','softshell','snakehead','bullhead'];

test('한 화면 도감에 14종 그림을 로드하고 표본과 이름이 겹치지 않는다',async({page},testInfo)=>{
  const poster=await openPoster(page,posterIds);
  await expect(poster).toContainText('연못 생물 도감 · 14/14');
  await expect(poster.locator('[data-codex-page]')).toHaveCount(0);
  await expect.poll(()=>poster.locator('.codex-art img').evaluateAll(images=>images.filter(img=>img.complete&&img.naturalWidth).length)).toBe(14);
  const numbers=await poster.locator('[data-codex-number]').evaluateAll(tiles=>tiles.map(tile=>Number(tile.dataset.codexNumber)));
  expect(numbers.sort((a,b)=>a-b)).toEqual(Array.from({length:14},(_,i)=>i+1));
  const overlaps=await poster.locator('[data-codex-number]').evaluateAll(tiles=>{
    const regions=tiles.map(tile=>tile.getBoundingClientRect());
    return regions.some((a,i)=>regions.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top));
  });
  expect(overlaps).toBe(false);
  await page.screenshot({path:testInfo.outputPath('codex-grid.png')});
});

test('미발견 정보 보호, 툴팁, 상세, 개별 NEW 저장과 작은 도감 창',async({page},testInfo)=>{
  const poster=await openPoster(page,['minnow','crucian','frog','shrimp','carp','goldfish','softshell','snakehead']);
  const tooltip=page.locator('#codex-tooltip');
  const unknown=poster.locator('[data-codex-number="2"]');
  const minnow=poster.locator('[data-codex-number="1"]');
  await expect(poster).toContainText('8/14');
  await expect(minnow).toContainText('NEW');
  await expect(unknown).toHaveAccessibleName(/미발견 \?\?\?/);
  expect(await unknown.evaluate(node=>node.outerHTML)).not.toMatch(/loach|미꾸라지|일반|날씨|포획/);
  await expect(unknown.locator('img')).toHaveCSS('filter',/brightness\(0\)/);
  await unknown.hover();
  await expect(tooltip).toBeHidden();
  await unknown.click({force:true});
  await expect(poster.locator('.codex-detail')).toHaveCount(0);
  await page.mouse.move(0,0);
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.codex-art img')].map(img=>img.decode())));
  await page.screenshot({path:testInfo.outputPath('poster-mixed-new.png')});
  await minnow.hover();
  await expect(tooltip).toContainText('최대 크기 · 19.2cm');
  await page.screenshot({path:testInfo.outputPath('poster-tooltip.png')});
  await minnow.focus();
  await page.keyboard.press('Enter');
  await expect(poster.getByRole('region',{name:'생물 상세 정보'})).toContainText('첫 발견 장소');
  await expect(minnow).not.toContainText('NEW');
  await page.screenshot({path:testInfo.outputPath('poster-detail.png')});
  const cleared=await readSave(page);
  expect(cleared.codex.minnow).toMatchObject({count:1,maxSize:19.2,unread:false});
  expect(cleared.codex.goldfish.unread).toBe(true);
  expect(cleared.money).toBe(77);
  expect(cleared.aquarium.displayed).toEqual({carp:2});
  expect(cleared.inventory.fish).toEqual({minnow:2});
  await expect(poster.locator('[data-codex-number="10"]')).toContainText('NEW');
  await page.reload();
  await page.locator('[data-panel="codex"]').click();
  await expect(poster.locator('[data-codex-number]')).toHaveCount(14);
  await page.setViewportSize({width:760,height:480});
  const gold=poster.locator('[data-codex-number="10"]');
  await gold.scrollIntoViewIfNeeded();
  await gold.hover();
  await expect(tooltip).toContainText('금붕어');
  await expect.poll(async()=>{
    const {x,y,width,height}=await tooltip.boundingBox();
    return x>=0&&y>=0&&x+width<=760&&y+height<=480;
  }).toBe(true);
  await page.mouse.move(0,0);
  await page.screenshot({path:testInfo.outputPath('poster-small.png')});
  await page.keyboard.press('Escape');
  await expect(poster).toHaveCount(0);
  await expect(tooltip).toBeHidden();
});

test('생물 그림이 로드되지 않아도 발견 이름과 상세 정보가 열려 있다',async({page})=>{
  await page.route('**/assets/codex/specimen-01.png',route=>route.abort());
  const poster=await openPoster(page,['minnow']);
  const specimen=poster.locator('[data-codex-number="1"]');
  await expect(specimen.getByText('이미지 없음')).toBeVisible();
  await specimen.click();
  await expect(poster.getByRole('region',{name:'생물 상세 정보'})).toContainText('피라미');
});

const aquariumRoomWidth=46*32;
async function openRoomGame(page,{x=1330,y=432,money=1000,rooms,placed=[],extra={}}={}){
  await page.addInitScript(({key,x,y,money,rooms,placed,extra})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,scene:'aquarium',player:{x,y,dir:'right'},money,absoluteMinutes:540,
      story:{firstTankRepaired:true,stage:3},aquarium:{rooms,displayed:{minnow:2},totalVisitors:4},placed,
      ...extra
    }));
  },{key:SAVE_KEY,x,y,money,rooms,placed,extra});
  await page.goto('/prototype/v3/');
  await expect(page.locator('#worldCanvas')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug?.viewport().scene)).toBe('aquarium');
}
async function openRoomPlan(page){
  await page.locator('[data-panel="aquarium"]').click();
  await page.getByRole('button',{name:'확장 관리'}).click();
  const plan=page.locator('.room-workspace');
  await expect(plan).toBeVisible();
  return plan;
}
async function buyRoom(plan,x,y){
  await plan.getByRole('button',{name:`${x}, ${y} 구매 위치`,exact:true}).click();
  await plan.getByRole('button',{name:'구매 확인',exact:true}).click();
  await plan.getByRole('button',{name:'구매 확정',exact:true}).evaluate(button=>{button.click();button.click();});
  await expect(plan.getByRole('button',{name:`${x}, ${y} 보유한 방`,exact:true})).toBeVisible();
}
async function walkRoomAxis(page,key,axis,expected,sign){
  await page.keyboard.down(key);
  try{
    await expect.poll(async()=>{
      const pos=await page.evaluate(()=>window.FishingAquariumDebug.player());
      return pos[axis]*sign;
    },{timeout:15000,intervals:[30]}).toBeGreaterThan(expected*sign);
  }finally{await page.keyboard.up(key);}
}

test('실제 방 구매와 2×2 통로 왕복, 카메라 클릭 및 새로고침',async({page},testInfo)=>{
  test.setTimeout(45000);
  const placed=[{uid:'stage80-original',type:'smallTank',tx:16,ty:16,rot:0,fish:{carp:2}}];
  await openRoomGame(page,{placed});
  await page.evaluate(()=>window.FishingAquariumArt.ready);
  await page.waitForFunction(()=>window.FishingAquariumDebug.camera().x>175);
  await page.screenshot({path:testInfo.outputPath('aquarium-before.png')});
  let plan=await openRoomPlan(page);
  await expect(plan).toContainText('보유 1개');
  await expect(plan.getByRole('button',{name:'1, -1 구매 위치',exact:true})).toHaveCount(0);
  await buyRoom(plan,1,0);
  await expect(plan).toContainText('보유 골드 750G');
  await page.keyboard.press('Escape');
  await walkRoomAxis(page,'KeyD','x',1570,1);
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  await expect(page.locator('#sceneFade')).not.toHaveClass(/active/);
  await page.screenshot({path:testInfo.outputPath('east-passage.png')});
  plan=await openRoomPlan(page);
  await buyRoom(plan,1,-1);
  await buyRoom(plan,0,-1);
  await expect(plan.locator('.room-link')).toHaveCount(8);
  await page.screenshot({path:testInfo.outputPath('room-plan.png')});
  await page.keyboard.press('Escape');
  await walkRoomAxis(page,'KeyD','x',2205,1);
  await walkRoomAxis(page,'KeyW','y',-100,-1);
  await expect(page.locator('#locationText')).toContainText('방 (1, -1)');
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.camera().y)).toBeLessThan(-300);
  await page.screenshot({path:testInfo.outputPath('north-passage.png')});
  await page.reload();
  await expect(page.locator('#locationText')).toContainText('방 (1, -1)');
  expect((await readSave(page)).money).toBe(250);
  expect((await readSave(page)).placed).toEqual(placed);
  expect((await readSave(page)).aquarium.displayed).toEqual({minnow:2});
  await walkRoomAxis(page,'KeyS','y',425,1);
  await walkRoomAxis(page,'KeyA','x',605,-1);
  const tank=page.locator('[data-tank-fish="carp"]');
  await clickWorld(page,535,525);
  await expect(tank).toContainText('×2');
});

test('760×480 확장 UI와 골드·가구·저장 실패 구매 차단',async({page},testInfo)=>{
  await page.setViewportSize({width:760,height:480});
  await openRoomGame(page,{money:250,placed:[{uid:'at-door',type:'plant',tx:43,ty:13,rot:0,fish:{}}]});
  const plan=await openRoomPlan(page);
  const east=plan.getByRole('button',{name:'1, 0 구매 위치',exact:true});
  await east.focus();
  await page.keyboard.press('Enter');
  await expect(plan.getByText(/가구나 시설/)).toBeVisible();
  await plan.getByRole('button',{name:'0, 1 구매 위치',exact:true}).click();
  await plan.getByRole('button',{name:'구매 확인',exact:true}).click();
  await page.screenshot({path:testInfo.outputPath('room-confirm-small.png')});
  const original=await page.evaluateHandle(()=>Storage.prototype.setItem);
  await page.evaluate(key=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===key)throw new DOMException('test quota','QuotaExceededError');
      return write.call(this,name,value);
    };
  },SAVE_KEY);
  await plan.getByRole('button',{name:'구매 확정',exact:true}).click();
  await expect(plan).toContainText('방과 골드가 그대로');
  await expect(plan).toContainText('보유 1개');
  await page.evaluate(write=>{Storage.prototype.setItem=write;},original);
  await buyRoom(plan,0,1);
  await plan.getByRole('button',{name:'0, 2 구매 위치',exact:true}).click();
  await expect(plan.getByText('골드가 부족합니다.')).toBeVisible();
  expect((await readSave(page)).aquarium.rooms).toHaveLength(2);
  expect((await readSave(page)).placed[0].uid).toBe('at-door');
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>window.FishingAquariumDebug.canStand(1472,432))).toBe(false);
});

test('512개 확장 방에서도 가시 방만 그리며 음수 위치는 저장된다',async({page})=>{
  const rooms=Array.from({length:512},(_,i)=>({x:-i,y:0}));
  await openRoomGame(page,{rooms,x:-510*aquariumRoomWidth+720,y:540});
  const debug=await page.evaluate(()=>({
    visible:window.FishingAquariumDebug.visibleAquariumRooms(),camera:window.FishingAquariumDebug.camera(),
    player:window.FishingAquariumDebug.player()
  }));
  expect(debug.visible).toBeGreaterThan(0);
  expect(debug.visible).toBeLessThanOrEqual(4);
  expect(debug.camera.x).toBeLessThan(0);
  const frame=await page.evaluate(()=>new Promise(resolve=>{
    const start=performance.now();
    let count=0;
    function step(){
      if(++count===30)resolve(performance.now()-start);
      else requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }));
  test.info().annotations.push({type:'Chromium 30 frames',description:`${Math.round(frame)}ms, ${debug.visible}/512 rooms`});
  expect(frame).toBeLessThan(6000);
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug?.player().x)).toBe(debug.player.x);
  const plan=await openRoomPlan(page);
  await expect(plan).toContainText('보유 512개');
  await expect(plan.locator('.room-cell')).toHaveCount(25);
});

test('8.0.1 굽이물 마을에는 줄기·벤치·울타리 충돌이 있고 나뭇잎 아래를 걸을 수 있다',async({page},testInfo)=>{
  await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({
    version:31,scene:'village',player:{x:478,y:570,dir:'down'}
  })),RIVER_SAVE);
  await page.goto('/prototype/v3/?map=river&collisionDebug=1');
  await page.waitForFunction(()=>window.FishingAquariumDebug?.viewport().scene==='village');
  const points=await page.evaluate(()=>{
    const {canStand}=window.FishingAquariumDebug;
    return [canStand(142,284),canStand(142,227),canStand(478,600),canStand(185,371)];
  });
  expect(points).toEqual([false,true,false,false]);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(350);
  await page.keyboard.up('KeyS');
  const {y}=await page.evaluate(()=>window.FishingAquariumDebug.player());
  expect(y).toBeGreaterThan(570);
  expect(y).toBeLessThan(587);
  await page.evaluate(()=>window.FishingAquariumArt.ready);
  await page.screenshot({path:testInfo.outputPath('collision-debug.png')});
});

test('8.0.1 에디터 울타리 회전 및 삭제가 충돌 표시와 저장에 반영된다',async({page},testInfo)=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('fishingAquarium_mapEditor_v1'))return;
    const village={width:960,height:640,blank:true,objects:[{id:'custom:fence',asset:'fence',x:384,y:288,w:96,h:32}]};
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{village,aquarium:{width:1024,height:640,objects:[]}}}));
  });
  await page.goto('/editor/');
  const select=page.locator('[data-object="custom:fence"]');
  await select.click();
  await page.getByRole('button',{name:'울타리 방향 전환'}).click();
  await page.locator('#showHit').check();
  await page.locator('#fit').click();
  await page.screenshot({path:testInfo.outputPath('collision-editor.png')});
  await page.locator('#save').click();
  await page.reload();
  await select.click();
  const object=await page.evaluate(()=>JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1')).scenes.village.objects[0]);
  expect(object.rotation).toBe(90);
  expect(object.collision.h).toBeGreaterThan(object.collision.w);
  page.once('dialog',dialog=>dialog.accept());
  await page.keyboard.press('Delete');
  await expect(select).toHaveCount(0);
});

test('8.0.1 32×20 아쿠아리움에서 외벽, 수조와 가구 충돌을 사용한다',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{
      village:{width:2048,height:1344,objects:[]},
      aquarium:{width:1024,height:640,objects:[
        {id:'spawn:player',x:670,y:520,w:24,h:32},
        {id:'custom:compact-tank',asset:'small-tank',x:620,y:360,w:95,h:58},
        {id:'custom:compact-desk',asset:'desk',x:730,y:475,w:68,h:50}
      ]}
    }}));
  });
  await page.goto('/prototype/v3/?map=draft&start=aquarium');
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug?.viewport().scene)).toBe('aquarium');
  expect(await page.evaluate(()=>[
    window.FishingAquariumDebug.canStand(970,520),
    window.FishingAquariumDebug.canStand(670,401),
    window.FishingAquariumDebug.canStand(750,498),
    window.FishingAquariumDebug.canStand(670,520)
  ])).toEqual([false,false,false,true]);
});

test('8.0.1 주민이 좁은 울타리를 피한 뒤 목적지로 계속 이동한다',async({page})=>{
  await page.addInitScript(()=>{
    const village={blank:true,width:960,height:640,objects:[
      {id:'spawn:player',x:128,y:480,w:24,h:32},
      {id:'npc:rohan',x:208,y:336,w:26,h:36,path:[{x:528,y:336},{x:208,y:336}]},
      {id:'custom:fence-vertical',asset:'fence',x:312,y:270,w:32,h:140,rotation:90,collision:{x:11,y:12,w:5,h:116}}
    ]};
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{village,aquarium:{width:1024,height:640,objects:[]}}}));
  });
  await page.goto('/prototype/v3/?map=draft');
  await page.waitForFunction(()=>window.FishingAquariumDebug?.npcPosition('rohan'));
  const positions=[];
  await expect.poll(async()=>{
    const point=await page.evaluate(()=>window.FishingAquariumDebug.npcPosition('rohan'));
    positions.push(point);
    return point.x;
  },{timeout:12000,intervals:[100]}).toBeGreaterThan(480);
  expect(positions.some(p=>p.y<=276||p.y>=404)).toBe(true);
  expect(positions.some(p=>p.x>317&&p.x<334&&p.y>=276&&p.y<=404)).toBe(false);
});

async function countRainStrokes(page){
  await page.addInitScript(()=>{
    window.rainStrokes=0;
    const draw=CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke=function(...args){
      if(this.canvas.id==='worldCanvas'&&/^rgba\(202, 225, 232, /.test(this.strokeStyle))window.rainStrokes++;
      return draw.apply(this,args);
    };
  });
}
async function expectDryCanvas(page){
  await page.evaluate(()=>{window.rainStrokes=0;});
  await page.waitForTimeout(200);
  expect(await page.evaluate(()=>window.rainStrokes)).toBe(0);
  await expect(page.locator('#weatherText')).toContainText('비');
}
for(const room of ['aquarium','shop','rohan']){
  test(`8.0.2 비 날씨를 유지하며 ${room} 입장 즉시 빗줄기를 숨기고 퇴장 후 복원한다`,async({page})=>{
    await countRainStrokes(page);
    const [,x,bottom,exitX,exitY]=newBuildings.find(entry=>entry[0]===room);
    await page.addInitScript(({x,bottom})=>localStorage.setItem('fishingAquarium_village6',JSON.stringify({
      version:31,absoluteMinutes:540,weather:'rain',player:{x,y:bottom+40,dir:'up'}
    })),{x,bottom});
    await page.goto(VILLAGE6);
    await expect.poll(()=>page.evaluate(()=>window.rainStrokes)).toBeGreaterThan(0);
    await page.waitForFunction(()=>{const d=window.FishingAquariumDebug;const {y}=d.player(),h=d.viewport().height;
      return Math.abs(d.camera().y-Math.max(0,Math.min(896-h,y-h/2)))<2;});
    await clickWorld(page,x,bottom-16);
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe(room==='rohan'?'home':room);
    await expectDryCanvas(page);
    expect(await worldCanvasFilter(page)).toBe('none');
    await clickWorld(page,exitX,exitY);
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
    await expect.poll(()=>page.evaluate(()=>window.rainStrokes)).toBeGreaterThan(0);
    await expectWorldFilter(page,'brightness(0.91)');
  });
}

test('8.0.2 작은 화면의 확장 방은 비가 없고 성능 표시가 선택적으로 나타난다',async({page})=>{
  await page.setViewportSize({width:760,height:480});
  await countRainStrokes(page);
  await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({
    version:31,weather:'rain',scene:'aquarium',player:{x:1800,y:544,dir:'right'},
    aquarium:{rooms:[{x:0,y:0},{x:1,y:0}],displayed:{minnow:2}}
  })),SAVE_KEY);
  await page.goto('/prototype/v3/');
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  await expect(page.locator('.performance-debug')).toHaveCount(0);
  await expectDryCanvas(page);
  expect(await worldCanvasFilter(page)).toBe('none');
  await page.goto('/prototype/v3/?performanceDebug=1');
  await expect(page.getByLabel('성능 진단')).toContainText('P99');
  await expect(page.getByLabel('성능 진단')).toBeInViewport();
  await expectDryCanvas(page);
});

const WEATHER_PRESETS_KEY='fishingAquarium_developer_weatherLighting_v1';
const worldCanvasFilter=page=>page.locator('#worldCanvas').evaluate(canvas=>getComputedStyle(canvas).filter);
const expectWorldFilter=(page,value)=>expect.poll(()=>worldCanvasFilter(page)).toContain(value);

test('8.0.3 월드 패널에서 세 가지 색감이 부드럽게 전환되고 실제 날씨는 유지된다',async({page})=>{
  await page.setViewportSize({width:760,height:480});
  await countRainStrokes(page);
  await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({
    version:31,absoluteMinutes:600,weather:'sunny',player:{x:850,y:590,dir:'down'}
  })),RIVER_SAVE);
  await page.goto(RIVER+'&developer=1');
  await expectWorldFilter(page,'brightness(1.03)');
  await page.getByText('개발자 도구',{exact:true}).click();
  await expect(page.getByRole('button',{name:'기본값 복원'})).toBeInViewport();
  const weather=page.locator('#developerWeather');
  await weather.selectOption('rain');
  await expect.poll(async()=>{
    const current=await worldCanvasFilter(page);
    return current!=='none'&&!current.includes('brightness(1.03)')&&!current.includes('brightness(0.91)');
  },{intervals:[40,80,120]}).toBe(true);
  await weather.selectOption('sunny');
  await weather.selectOption('cloudy');
  await expectWorldFilter(page,'brightness(0.96)');
  await weather.selectOption('rain');
  await expectWorldFilter(page,'brightness(0.91)');
  await expect.poll(()=>page.evaluate(()=>window.rainStrokes)).toBeGreaterThan(0);
  await expect(page.locator('#weatherText')).toContainText('맑음');
  await page.locator('#developerWeatherPreview').uncheck();
  await expectWorldFilter(page,'brightness(1.03)');
});

test('8.0.3 프리셋은 선택한 날씨만 저장하고 기본값 복원과 새로고침을 지원한다',async({page})=>{
  await page.goto(RIVER+'&developer=1');
  await page.getByText('개발자 도구',{exact:true}).click();
  const weather=page.locator('#developerWeather');
  const brightness=page.getByRole('slider',{name:/밝기/});
  const saturation=page.getByRole('slider',{name:/채도/});
  const temperature=page.getByRole('slider',{name:/색온도/});
  await weather.selectOption('rain');
  await brightness.fill('88');
  await saturation.fill('76');
  await temperature.fill('-50');
  await brightness.press('ArrowRight');
  await expect(brightness).toHaveValue('89');
  await expectWorldFilter(page,'saturate(0.76)');
  await page.getByRole('button',{name:'프리셋 저장'}).click();
  const stored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),WEATHER_PRESETS_KEY);
  expect(stored.rain).toMatchObject({brightness:89,saturation:76,temperature:-50});
  expect(stored.sunny).toMatchObject({brightness:103,saturation:105,temperature:24});
  await page.reload();
  await page.getByText('개발자 도구',{exact:true}).click();
  await weather.selectOption('rain');
  await expect(brightness).toHaveValue('89');
  await expect(temperature).toHaveValue('-50');
  await page.getByRole('button',{name:'기본값 복원'}).click();
  await expect(temperature).toHaveValue('-34');
  await expectWorldFilter(page,'brightness(0.91)');
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).rain.brightness,WEATHER_PRESETS_KEY)).toBe(91);
});

test('8.0.3 야간 비 색감은 약하게 적용되고 성능 비교 스위치는 색감만 끈다',async({page})=>{
  await countRainStrokes(page);
  await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({
    version:31,absoluteMinutes:1260,weather:'rain',player:{x:850,y:590,dir:'down'}
  })),RIVER_SAVE);
  await page.goto(RIVER);
  await expectWorldFilter(page,'brightness(0.937)');
  await expect(page.locator('#developerTools')).toBeHidden();
  await page.goto(RIVER+'&worldLighting=0');
  await expect(page.locator('#weatherText')).toContainText('비');
  expect(await worldCanvasFilter(page)).toBe('none');
  await expect.poll(()=>page.evaluate(()=>window.rainStrokes)).toBeGreaterThan(0);
});

for(const [layout,door,bank] of [['expanded',192,336],['compact',218,304]]){
  test(`8.1-A ${layout} 주택 출입, 수관과 줄기, 전망대 계단의 실제 이동`,async({page})=>{
    await page.addInitScript(({layout,door})=>localStorage.setItem('fishingAquarium_scale-'+layout,JSON.stringify({
      version:31,absoluteMinutes:600,weather:'sunny',player:{x:door,y:590,dir:'up'}
    })),{layout,door});
    await page.goto('/prototype/v3/?map=scale-'+layout);
    const scene=()=>page.evaluate(()=>window.FishingAquariumDebug?.viewport().scene);
    await expect.poll(scene).toBe('village');
    const stand=(x,y)=>page.evaluate(([x,y])=>window.FishingAquariumDebug.canStand(x,y),[x,y]);
    expect(await stand(door,520)).toBe(false);
    expect(await stand(door,571)).toBe(true);
    expect(await stand(142,285)).toBe(false);
    expect(await stand(142,240)).toBe(true);
    expect(await stand(1520,272)).toBe(false);
    expect(await stand(1616,272)).toBe(true);
    // Wait until the camera has settled before converting the door's world position.
    await page.waitForFunction(()=>{
      const debug=window.FishingAquariumDebug;
      const destination=debug.player().y-debug.viewport().height/2;
      return Math.abs(debug.camera().y-destination)<1;
    });
    await clickWorld(page,door,531);
    await expect.poll(scene).toBe('home');
    await clickWorld(page,160,284);
    await expect.poll(scene).toBe('village');

    const context=page.context();
    await page.close();
    const lookout=await context.newPage();
    await lookout.addInitScript(({bank,layout})=>localStorage.setItem('fishingAquarium_scale-'+layout,JSON.stringify({
      version:31,absoluteMinutes:600,weather:'sunny',player:{x:1616,y:bank,dir:'up'}
    })),{bank,layout});
    await lookout.goto('/prototype/v3/?map=scale-'+layout);
    const position=()=>lookout.evaluate(()=>window.FishingAquariumDebug?.player());
    await expect.poll(async()=>(await position())?.y).toBe(bank);
    await lookout.keyboard.down('KeyW');
    await expect.poll(async()=>(await position()).y).toBeLessThan(205);
    await lookout.keyboard.up('KeyW');
    await lookout.keyboard.down('KeyS');
    await expect.poll(async()=>(await position()).y).toBeGreaterThan(bank-5);
    await lookout.keyboard.up('KeyS');
    const npc=()=>lookout.evaluate(()=>window.FishingAquariumDebug.npcPosition('yotri'));
    await expect.poll(async()=>(await npc()).y,{timeout:10000}).toBeLessThan(215);
    expect((await npc()).x).toBeGreaterThan(1568);
  });
}

test('8.1-A 기존 굽이물 저장을 유지하고 에디터에서 시제품 JSON을 내보낸다',async({page})=>{
  await page.addInitScript(key=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,absoluteMinutes:600,money:321,weather:'sunny',player:{x:560,y:528,dir:'down'}
    }));
  },RIVER_SAVE);
  await page.goto(RIVER);
  await expect(page.locator('#moneyText')).toHaveText('321G');
  await page.goto('/prototype/v3/?map=scale-compact');
  await expect(page.locator('#locationText')).toContainText('압축 배치');
  await page.goto(RIVER);
  await expect(page.locator('#moneyText')).toHaveText('321G');
  await page.goto('/editor/?study=expanded');
  await expect(page.locator('#status')).toContainText('8.1-A 공간 확장');
  const file=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]).then(([download])=>download.path());
  const parsed=JSON.parse(require('node:fs').readFileSync(file,'utf8'));
  expect(parsed.scenes.village.terrain['47,9']).toBe('lookout-cliff');
  expect(parsed.scenes.village.objects.find(o=>o.id==='custom:luka')).toMatchObject({asset:'house-scale-study',w:160,h:140});
  await page.locator('#file').setInputFiles({name:'study.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(parsed))});
  await expect(page.locator('#status')).toContainText('JSON');
});

const RENEWED='/prototype/v3/?map=river-renewed';
const RENEWED_SAVE='fishingAquarium_river-renewed';

test('8.1-B 3타일 전망대와 기존 시설 및 새 가구점을 연결하며 수심과 충돌을 보존한다',async({page})=>{
  await page.goto(RENEWED);
  await expect(page.locator('#locationText')).toContainText('리뉴얼');
  const result=await page.evaluate(async()=>{
    const map=window.FishingAquariumMap, traversal=window.FishingAquariumTraversal;
    const {scenes:{village}}=await map.fetchRenewedVillage();
    const original=(await map.fetchRiverVillage()).scenes.village;
    const grid=traversal.compile(village,village.objects);
    const {canStand}=window.FishingAquariumDebug;
    const queue=[[17,16]], reached=new Set(['17,16']);
    for(const [x,y] of queue)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=x+dx,b=y+dy,k=a+','+b;
      if(!reached.has(k)&&grid.canStep(x,y,a,b)&&canStand(a*32+16,b*32+16)){
        reached.add(k);queue.push([a,b]);
      }
    }
    const doors=village.objects.filter(o=>o.room||['building:shop','building:aquarium'].includes(o.id));
    const untouched=village.objects.filter(o=>o.collision).map(o=>o.id);
    const depths=scene=>Object.entries(scene.tiles).filter(([,type])=>['near','mid','far'].includes(type));
    return {theme:village.theme,width:village.width,height:village.height,errors:[...grid.errors],
      depths:JSON.stringify(depths(village))===JSON.stringify(depths(original)),
      collision:original.objects.filter(o=>o.collision).every(o=>untouched.includes(o.id)),
      stairs:village.objects.find(o=>o.id==='custom:lookout-stairs').h,
      wall:canStand(1520,302),steps:canStand(1616,302),outlook:reached.has('50,5'),
      doors:doors.filter(o=>reached.has(Math.floor((o.x+o.w/2)/32)+','+Math.floor((o.y+o.h+38)/32))).map(o=>o.id)};
  });
  expect(result).toMatchObject({theme:'renewed',width:2048,height:1344,errors:[],depths:true,collision:true,
    stairs:96,wall:false,steps:true,outlook:true});
  expect(result.doors.sort()).toEqual([
    'building:aquarium','building:shop','custom:luka','custom:resident',
    'custom:river-woodworks','custom:rohan','custom:shore-cottage','custom:workshop','custom:yotri'
  ]);
});

test('8.1-B 별도 저장 키와 에디터 JSON에 리뉴얼 표현이 유지된다',async({page})=>{
  await page.addInitScript(({oldKey,newKey})=>{
    for(const [key,money] of [[oldKey,321],[newKey,654],['fishingAquarium_scale-expanded',123],['fishingAquarium_scale-compact',234]]){
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:31,money}));
    }
  },{oldKey:RIVER_SAVE,newKey:RENEWED_SAVE});
  for(const [path,money] of [[RIVER,'321G'],[RENEWED,'654G'],['/prototype/v3/?map=scale-expanded','123G'],['/prototype/v3/?map=scale-compact','234G'],[RENEWED,'654G']]){
    await page.goto(path);
    await expect(page.locator('#moneyText')).toHaveText(money);
  }
  await page.goto('/editor/?study=renewed');
  await expect(page.locator('#status')).toContainText('8.1-B');
  await page.locator('#category-terrain').click();
  await page.locator('#showTraversal').check();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const file=await download.path();
  const data=JSON.parse(require('node:fs').readFileSync(file,'utf8'));
  expect(data.scenes.village.theme).toBe('renewed');
  await page.locator('#file').setInputFiles(file);
  await expect(page.locator('#status')).toContainText('JSON');
});

test('8.1-C 갱신된 마을에서 관리 탭으로 수조·운영·확장에 접근한다',async({page})=>{
  await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({
    version:31,scene:'village',absoluteMinutes:600,money:1000,
    story:{firstTankRepaired:true,stage:3},aquarium:{displayed:{minnow:2},ticketPrice:5}
  })),RENEWED_SAVE);
  await page.goto(RENEWED);
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug?.aquariumSize())).toEqual({cols:24,rows:16});
  await page.locator('[data-panel="aquarium"]').click();
  const panel=page.locator('#modalContent');
  await expect(panel).toContainText('2/10마리');
  await panel.getByRole('button',{name:'입장료 올리기'}).click();
  await expect(panel).toContainText('입장료 6G');
  await panel.getByRole('button',{name:'메인 수조 관리'}).click();
  await expect(panel).toContainText('메인 수조');
  await expect(page.locator('.tank-workspace')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-panel="aquarium"]').click();
  await panel.getByRole('button',{name:'확장 관리'}).click();
  const plan=page.locator('.room-workspace');
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])await buyRoom(plan,x,y);
  const persisted=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RENEWED_SAVE);
  expect(persisted.aquarium.rooms).toHaveLength(5);
  expect(persisted.aquarium.displayed.minnow).toBe(2);
  expect(persisted.money).toBe(0);
});

test('8.1-C 구형 32×20 저장을 보존하며 좁은 공간과 확장 방에 복구한다',async({page})=>{
  const legacy={version:31,scene:'aquarium',absoluteMinutes:600,money:725,
    player:{x:1160,y:510,dir:'up'},story:{firstTankRepaired:true,stage:3},
    aquarium:{layoutSize:[32,20],rooms:[{x:0,y:0},{x:1,y:0}],displayed:{minnow:2},totalVisitors:6},
    placed:[{uid:'old-origin',type:'smallTank',tx:27,ty:14,rot:0,fish:{carp:2}},
      {uid:'old-east',type:'smallTank',tx:38,ty:8,rot:1,fish:{minnow:1}}]};
  await page.addInitScript(({key,legacy})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(legacy));
  },{key:RENEWED_SAVE,legacy});
  await page.goto(RENEWED);
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  const persist=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RENEWED_SAVE);
  await expect.poll(async()=>(await persist()).aquarium.layoutSize,{timeout:10000}).toEqual([24,16]);
  const first=await persist();
  expect(first.placed.map(p=>[p.uid,p.fish])).toEqual(legacy.placed.map(p=>[p.uid,p.fish]));
  expect(first.placed[0].tx).toBeLessThan(24);
  expect(first.placed[1].tx).toBeGreaterThanOrEqual(24);
  expect(first.aquarium.rooms).toEqual(legacy.aquarium.rooms);
  expect(first.aquarium.displayed).toEqual(legacy.aquarium.displayed);
  expect(first.aquarium.totalVisitors).toBe(6);
  expect(first.money).toBe(725);
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key+':before-24x16')),RENEWED_SAVE)).toEqual(legacy);
  await page.reload();
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  expect((await persist()).placed).toEqual(first.placed);
  expect(await page.evaluate(()=>window.FishingAquariumDebug.saveStatus().migrated)).toBe(false);
});

test('8.1-C 공간이 부족한 구형 가구와 생물은 탭에서 복구 가능하게 남는다',async({page})=>{
  await page.addInitScript(key=>{
    if(localStorage.getItem(key))return;
    localStorage.setItem(key,JSON.stringify({version:31,scene:'aquarium',absoluteMinutes:600,
      player:{x:176,y:700,dir:'up'},
      aquarium:{layoutSize:[46,27],displayed:{minnow:2}},
      placed:Array.from({length:100},(_,i)=>({type:'smallTank',uid:'saved-'+i,tx:32,ty:19,rot:0,fish:{carp:1}}))
    }));
  },RENEWED_SAVE);
  await page.goto(RENEWED);
  await page.locator('[data-panel="aquarium"]').click();
  await expect(page.getByRole('button',{name:'다시 배치'}).first()).toBeVisible();
  const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RENEWED_SAVE);
  await expect.poll(async()=>(await save()).aquarium.layoutSize,{timeout:10000}).toEqual([24,16]);
  const snapshot=await save();
  expect(snapshot.placed).toHaveLength(100);
  expect(snapshot.placed.filter(p=>p.stored).length).toBeGreaterThan(0);
  expect(snapshot.placed.every(p=>p.fish.carp===1)).toBe(true);
  expect(new Set(snapshot.placed.map(p=>p.uid)).size).toBe(100);
  await page.reload();
  await page.locator('[data-panel="aquarium"]').click();
  await expect(page.getByRole('button',{name:'다시 배치'}).first()).toBeVisible();
  expect((await save()).placed).toEqual(snapshot.placed);
});

test('8.1-C.1 신규 24×16 전시관에는 메인 수조만 있고 지급품이 생기지 않는다',async({page})=>{
  await page.goto(RENEWED+'&start=aquarium');
  const panel=page.locator('#modalContent');
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug?.aquariumSize())).toEqual({cols:24,rows:16});
  expect(await page.evaluate(()=>window.FishingAquariumDebug.player())).toMatchObject({x:144,y:416});
  expect(await page.evaluate(()=>window.FishingAquariumDebug.canStand(176,330))).toBe(true);
  const fixtures=await page.evaluate(async()=>(await window.FishingAquariumMap.fetchRenewedVillage()).scenes.aquarium.objects);
  expect(fixtures).toEqual([]);
  await page.locator('[data-panel="aquarium"]').click();
  await expect(panel.getByRole('button',{name:'메인 수조 관리'})).toHaveCount(1);
  await expect(panel.getByRole('button',{name:'수조 관리',exact:true})).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('#buildButton').click();
  await expect(panel.getByRole('button',{name:'배치 시작'})).toHaveCount(8);
  for(const button of await panel.getByRole('button',{name:'배치 시작'}).all())await expect(button).toBeDisabled();
  await page.keyboard.press('Escape');
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RENEWED_SAVE);
  expect(await read()).toMatchObject({money:0,placed:[],buildInventory:{smallTank:0,rug:0,plant:0},aquarium:{rooms:[{x:0,y:0}]}});
  await page.reload();
  await page.locator('[data-panel="aquarium"]').click();
  await expect(panel.getByRole('button',{name:'메인 수조 관리'})).toHaveCount(1);
  expect((await read()).placed).toEqual([]);
});

async function recordAquariumDrawOrder(page){
  await page.addInitScript(()=>{
    window.aquariumDraws=[];
    window.aquariumRightmostVisitor=0;
    const ctx=CanvasRenderingContext2D.prototype;
    const clear=ctx.clearRect,draw=ctx.drawImage,fill=ctx.fillRect;
    ctx.clearRect=function(...args){
      if(this.canvas.id==='worldCanvas')window.aquariumDraws=[];
      return clear.apply(this,args);
    };
    ctx.drawImage=function(image,...args){
      if(this.canvas.id==='worldCanvas'){
        const match=image?.src?.match(/\/(interior-rug|player|tank)\.png(?:\?|$)/);
        if(match)window.aquariumDraws.push(match[1]==='interior-rug'?(args[2]===252?'rug':'placed-rug'):match[1]);
      }
      return draw.call(this,image,...args);
    };
    ctx.fillRect=function(...args){
      if(this.canvas.id==='worldCanvas'){
        if(this.fillStyle==='#d98b70'){
          window.aquariumDraws.push('visitor');
          window.aquariumRightmostVisitor=Math.max(window.aquariumRightmostVisitor,this.getTransform().e);
        }
      }
      return fill.apply(this,args);
    };
  });
}

test('8.1-C.1 편집 지도 러그를 수조와 플레이어 및 방문객보다 먼저 그린다',async({page})=>{
  await recordAquariumDrawOrder(page);
  await page.addInitScript(()=>{
    Math.random=()=>0;
    localStorage.setItem('fishingAquarium_mapEditor_v1',JSON.stringify({version:1,scenes:{
      village:{width:2048,height:1344,theme:'renewed',objects:[]},
      aquarium:{width:768,height:512,objects:[
        {id:'spawn:player',x:352,y:373,w:24,h:32},
        {id:'custom:floor-rug',asset:'rug',x:206,y:320,w:252,h:113,collision:null}
      ]}
    }}));
    localStorage.setItem('fishingAquarium_mapPlay_v1',JSON.stringify({
      version:31,absoluteMinutes:660,story:{firstTankRepaired:true,stage:3},
      aquarium:{layoutSize:[24,16],isOpen:true,displayed:{carp:2}}
    }));
  });
  await page.goto('/prototype/v3/?map=draft&start=aquarium');
  await page.evaluate(()=>window.FishingAquariumArt.ready);
  await expect.poll(()=>page.evaluate(()=>window.aquariumDraws),{timeout:9000}).toEqual(
    expect.arrayContaining(['rug','tank','player','visitor']));
  await expect.poll(()=>page.evaluate(()=>window.aquariumRightmostVisitor+window.FishingAquariumDebug.camera().x),
    {timeout:9000}).toBeGreaterThan(220);
  const order=await page.evaluate(()=>window.aquariumDraws);
  for(const marker of ['tank','player','visitor'])expect(order.indexOf('rug')).toBeLessThan(order.indexOf(marker));
});

test('8.1-C.1 기존 가구·전시 상태를 보존하고 확장 방에 보유 러그를 설치한다',async({page})=>{
  await recordAquariumDrawOrder(page);
  await page.addInitScript(key=>{
    if(localStorage.getItem(key))return;
    localStorage.setItem(key,JSON.stringify({
      version:31,scene:'aquarium',absoluteMinutes:600,money:815,player:{x:910,y:400,dir:'up'},
      story:{firstTankRepaired:true,stage:3},aquarium:{layoutSize:[24,16],rooms:[{x:0,y:0},{x:1,y:0}],
        displayed:{minnow:3},totalVisitors:7},
      buildInventory:{smallTank:1,rug:1,plant:0},
      placed:[{uid:'previous-tank',type:'smallTank',tx:18,ty:5,rot:0,fish:{carp:2}}]
    }));
  },RENEWED_SAVE);
  await page.goto(RENEWED);
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  await page.waitForFunction(()=>window.FishingAquariumDebug?.camera().x>200);
  await page.locator('#buildButton').click();
  await page.locator('.build-item').filter({hasText:'봄빛 러그'}).getByRole('button',{name:'배치 시작'}).click();
  await clickWorld(page,910,322);
  await expect(page.locator('#toast')).toContainText('설치 완료');
  await expect.poll(()=>page.evaluate(()=>window.aquariumDraws),{timeout:7000}).toEqual(expect.arrayContaining(['placed-rug','player']));
  const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RENEWED_SAVE);
  const installed=await read();
  expect(installed).toMatchObject({money:815,buildInventory:{smallTank:1,rug:0,plant:0},
    aquarium:{layoutSize:[24,16],rooms:[{x:0,y:0},{x:1,y:0}],displayed:{minnow:3},totalVisitors:7},
    placed:[{uid:'previous-tank',fish:{carp:2}},{type:'rug',tx:28,ty:10}]});
  await page.keyboard.down('KeyW');
  try{
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.player().y)).toBeLessThan(371);
  }finally{await page.keyboard.up('KeyW');}
  const order=await page.evaluate(()=>window.aquariumDraws);
  expect(order.indexOf('placed-rug')).toBeLessThan(order.indexOf('player'));
  await page.reload();
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  expect((await read()).placed).toEqual(installed.placed);
  expect(await page.evaluate(()=>window.FishingAquariumDebug.saveStatus().migrated)).toBe(false);
});

const DEV82=RENEWED+'&developer=1';
const DEV82_SAVE='fishingAquarium_dev82:'+RENEWED_SAVE;
async function openWorkbench(page){
  await page.goto(DEV82);
  const panel=page.locator('#developerTools');
  await expect(panel).toBeVisible();
  await panel.locator('summary').click();
  return panel;
}
const devTab=(panel,name)=>panel.getByRole('tab',{name,exact:true}).click();

test('8.2 일반 저장과 개발 작업을 분리하고 골드·시간·저장 복원·초기화를 지원한다',async({page})=>{
  await page.addInitScript(key=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,money:734,absoluteMinutes:600
    }));
  },RENEWED_SAVE);
  await page.goto(RENEWED);
  await expect(page.locator('#developerTools')).toBeHidden();
  await expect(page.locator('#moneyText')).toHaveText('734G');
  const panel=await openWorkbench(page);
  await devTab(panel,'플레이어');await devTab(panel,'골드');
  await panel.getByRole('spinbutton',{name:'골드',exact:true}).fill('200');
  await panel.getByRole('button',{name:'금액 적용'}).click();
  await panel.getByRole('button',{name:'100G 추가',exact:true}).click();
  await expect(page.locator('#moneyText')).toHaveText('300G');
  await devTab(panel,'환경 설정');await devTab(panel,'시간');
  await panel.getByRole('button',{name:'정지 / 재개'}).click();
  await panel.locator('#devTime').fill('03:30');
  await panel.getByRole('button',{name:'시간 적용'}).click();
  await expect(page.locator('#timeText')).toHaveText('03:30');
  await panel.getByRole('button',{name:'1시간 진행'}).click();
  await expect(page.locator('#timeText')).toHaveText('04:30');
  await devTab(panel,'데이터 관리');
  await panel.getByRole('button',{name:'개발 상태 저장'}).click();
  await devTab(panel,'플레이어');
  await panel.getByRole('button',{name:'100G 추가',exact:true}).click();
  await devTab(panel,'데이터 관리');
  page.once('dialog',dialog=>dialog.accept());
  await panel.getByRole('button',{name:'저장본 불러오기'}).click();
  await expect(page.locator('#moneyText')).toHaveText('300G');
  const stored=await page.evaluate(([normal,dev])=>[normal,dev].map(k=>JSON.parse(localStorage.getItem(k))),[RENEWED_SAVE,DEV82_SAVE]);
  expect(stored[0].money).toBe(734);
  expect(stored[1]).toMatchObject({money:300,developerSettlementIndex:0});
  await panel.locator('summary').click();
  await expect(panel.getByRole('tab',{name:'데이터 관리'})).toHaveAttribute('aria-selected','true');
  await devTab(panel,'초기화');
  page.once('dialog',dialog=>dialog.dismiss());
  await panel.getByRole('button',{name:'개발 데이터 전체 초기화'}).click();
  await expect(page.locator('#moneyText')).toHaveText('300G');
  page.once('dialog',dialog=>dialog.accept());
  await panel.getByRole('button',{name:'개발 데이터 전체 초기화'}).click();
  await expect(page.locator('#moneyText')).toHaveText('0G');
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).money,RENEWED_SAVE)).toBe(734);
});

test('8.2 NPC 길 표시, 안전한 실내 이동, 테스트 재고 및 실측 성능',async({page})=>{
  await page.setViewportSize({width:1920,height:1080});
  const panel=await openWorkbench(page);
  const size=await panel.boundingBox();
  const resize=panel.locator('#devResize');
  await resize.focus();await page.keyboard.press('ArrowRight');
  expect((await panel.boundingBox()).width).toBeGreaterThan(size.width);
  const move=panel.locator('#devMove');
  await move.focus();await page.keyboard.press('ArrowRight');
  expect((await panel.boundingBox()).x).toBeGreaterThan(size.x);
  await devTab(panel,'NPC 관리');await devTab(panel,'경로 탐색');
  await panel.getByRole('button',{name:'경로 표시 / 숨기기'}).click();
  await expect(panel.locator('#devReadout')).toContainText('경로 표시 켜짐');
  await panel.getByRole('button',{name:'경로 재계산'}).click();
  await expect(panel.getByRole('status')).toContainText('다시 계산');
  await devTab(panel,'플레이어');await devTab(panel,'순간이동');
  await panel.getByLabel('이동 위치').selectOption('interior');
  await panel.getByRole('button',{name:'이동하기'}).click();
  await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('aquarium');
  const free=await page.evaluate(()=>{const d=window.FishingAquariumDebug,p=d.player();return d.canStand(p.x,p.y);});
  expect(free).toBe(true);
  await devTab(panel,'아쿠아리움');await devTab(panel,'테스트 아이템');
  await panel.getByLabel('기존 설치물').selectOption('rug');
  await panel.getByRole('button',{name:'테스트 지급'}).click();
  await expect(panel.locator('#devReadout')).toContainText('봄빛 러그 ×1');
  await devTab(panel,'성능 분석');
  await expect(panel.locator('#devReadout')).toContainText(/P99 \d+\.\dms/);
  const [download]=await Promise.all([page.waitForEvent('download'),panel.getByRole('button',{name:'JSON 내보내기'}).click()]);
  const data=JSON.parse(require('node:fs').readFileSync(await download.path(),'utf8'));
  expect(data).toMatchObject({scene:'aquarium',averageFps:expect.any(Number),p99:expect.any(Number),objects:expect.any(Number)});
  expect(data.averageFps).toBeGreaterThan(0);
});

test('8.2 통합 에디터의 타일·오브젝트 변경, 실행 취소와 개발 맵 적용',async({page})=>{
  test.setTimeout(45000);
  const panel=await openWorkbench(page);
  await devTab(panel,'월드 편집');
  await panel.getByRole('button',{name:'맵 에디터 열기'}).click();
  const editor=page.frameLocator('iframe[title="통합 맵 에디터"]');
  await expect(editor.locator('#status')).toContainText('8.1-B',{timeout:15000});
  await editor.locator('#showGrid').uncheck();
  await editor.locator('#tileTool').selectOption('brush');
  await editor.locator('#tileKind').selectOption('stone');
  await editor.locator('#canvas').click({position:{x:95,y:75}});
  await expect(editor.locator('#undo')).toBeEnabled();
  await editor.locator('#undo').click();
  await editor.locator('#redo').click();
  // Add a known object through the existing asset palette.
  await editor.locator('#category-nature').click();
  await editor.locator('#palette [data-asset="pine"]').click();
  await editor.locator('#canvas').click({position:{x:110,y:80}});
  await editor.locator('#play').click();
  await expect(page).toHaveURL(/devDraft=/);
  const state=await page.evaluate(async()=>({
    dev:JSON.parse(localStorage.getItem('fishingAquarium_mapEditor_v1:developer82')),
    ordinary:localStorage.getItem('fishingAquarium_mapEditor_v1'),
    baseline:(await window.FishingAquariumMap.fetchRenewedVillage()).scenes.village.objects
  }));
  expect(state.ordinary).toBeNull();
  const saved=state.dev.scenes.village.objects;
  const originalIds=new Set(state.baseline.map(object=>object.id));
  expect(saved.filter(object=>originalIds.has(object.id))).toEqual(state.baseline);
  expect(saved.filter(object=>!originalIds.has(object.id))).toEqual([
    expect.objectContaining({asset:'pine',id:expect.stringMatching(/^custom:/)})
  ]);
});

test('8.2 실제 개발 날씨·날짜와 04:00 정산 보호, 기존 아이템 지급',async({page})=>{
  await page.addInitScript(key=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:31,absoluteMinutes:1650,money:100,developerSettlementIndex:0,
      aquarium:{todayVisitors:5,todayTicketRevenue:25}
    }));
  },DEV82_SAVE);
  const panel=await openWorkbench(page);
  await panel.locator('#developerWeather').selectOption('rain');
  await panel.getByRole('button',{name:'게임 날씨 적용'}).click();
  await expect(page.locator('#weatherText')).toContainText('비');
  await devTab(panel,'시간');
  await panel.getByRole('button',{name:'정지 / 재개'}).click();
  await panel.getByRole('button',{name:'1시간 진행'}).click();
  await expect(page.locator('#moneyText')).toHaveText('125G');
  await page.keyboard.press('Escape');
  if(!await panel.locator('#devSubtabs').isVisible())await panel.locator('summary').click();
  await panel.locator('#devTime').fill('03:30');
  await panel.getByRole('button',{name:'시간 적용'}).click();
  await panel.getByRole('button',{name:'1시간 진행'}).click();
  await expect(page.locator('#moneyText')).toHaveText('125G');
  await devTab(panel,'날짜');
  await panel.getByRole('spinbutton',{name:'날짜',exact:true}).fill('4');
  await panel.getByRole('button',{name:'날짜 적용'}).click();
  await expect(page.locator('#dateText')).toContainText('4');
  await devTab(panel,'플레이어');await devTab(panel,'인벤토리');
  await panel.getByLabel('지급할 아이템').selectOption('iceBomb');
  await panel.getByRole('button',{name:'테스트 지급'}).click();
  await expect(panel.locator('#devReadout')).toContainText('iceBomb ×1');
});

test('8.2 터치 전용 브라우저에서는 개발자 도구를 초기화하지 않는다',async({browser})=>{
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:430,height:800}});
  try{
    const page=await context.newPage();
    await page.goto(DEV82);
    await expect(page.locator('#worldCanvas')).toBeVisible();
    await expect(page.locator('#developerTools')).toBeHidden();
    await expect(page.locator('#locationText')).toContainText('굽이물 마을');
    expect(await page.evaluate(key=>localStorage.getItem(key),DEV82_SAVE)).toBeNull();
  }finally{await context.close();}
});

async function seedFurniturePlay(page, overrides) {
  await page.addInitScript(({ key, data }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
  }, { key: RENEWED_SAVE, data: { version: 31, absoluteMinutes: 660,
    story: { firstTankRepaired: true, stage: 3 }, aquarium: { layoutSize: [24, 16] }, ...overrides } });
  await page.goto(RENEWED);
  await page.waitForFunction(() => window.FishingAquariumDebug);
}

function furnitureSave(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), RENEWED_SAVE);
}

test('8.3 마을 가구점 출입, 골드 부족, 구매 1회 차감과 새로고침', async ({ page }, info) => {
  await seedFurniturePlay(page, { scene: 'village', player: { x: 592, y: 236, dir: 'up' }, money: 80 });
  await page.evaluate(() => window.FishingAquariumArt.ready);
  const connected = await page.evaluate(() => {
    const free = window.FishingAquariumDebug.canStand;
    const queue = [[592, 236]], seen = new Set(['592,236']);
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      if (Math.hypot(x - 560, y - 528) < 20) return true;
      for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) {
        const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
        if (nx < 400 || nx > 790 || ny < 215 || ny > 600 || seen.has(key) || !free(nx, ny)) continue;
        seen.add(key); queue.push([nx, ny]);
      }
    }
    return false;
  });
  expect(connected).toBe(true);
  await expect(page.locator('#interactionHint')).toContainText('원목 가구점');
  await page.screenshot({ path: info.outputPath('woodworks-exterior.png') });
  await clickWorld(page, 592, 207);
  await expect(page.locator('#locationText')).toContainText('원목 가구점');
  await page.screenshot({ path: info.outputPath('woodworks-interior.png') });
  await page.keyboard.down('KeyW');
  try {
    await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.player().y)).toBeLessThan(232);
  } finally { await page.keyboard.up('KeyW'); }
  await clickWorld(page, 208, 141);
  const shop = page.locator('#modalContent');
  await expect(shop.getByRole('heading', { name: '굽이물 원목 가구점' })).toBeVisible();
  await expect(shop.locator('.furniture-card')).toHaveCount(8);
  await expect(shop.locator('[data-id=table]')).toBeDisabled();
  await expect(shop.locator('[data-id=table]')).toContainText('골드 부족');
  await page.screenshot({ path: info.outputPath('woodworks-catalog.png') });
  await shop.locator('[data-id=bench]').dblclick();
  await expect(shop.getByRole('status')).toContainText('1개');
  expect(await furnitureSave(page)).toMatchObject({ money: 5, scene: 'village', buildInventory: { bench: 1 } });
  await page.locator('#modalClose').click();
  await clickWorld(page, 208, 277);
  await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.viewport().scene)).toBe('village');
  await page.reload();
  await expect(page.locator('#moneyText')).toHaveText('5G');
  expect((await furnitureSave(page)).buildInventory.bench).toBe(1);
});

test('8.3 배치 제한, 이동 취소, 회수와 재설치 후 저장 보존', async ({ page }, info) => {
  await seedFurniturePlay(page, { scene: 'aquarium', player: { x: 300, y: 430, dir: 'up' },
    money: 200, buildInventory: { bench: 1, rug: 1 },
    placed: [{ uid: 'legacy-plant', type: 'plant', tx: 19, ty: 12 }],
    aquarium: { layoutSize: [24, 16], rooms: [{ x: 0, y: 0 }, { x: 1, y: 0 }], displayed: { carp: 1 } } });
  await expect(page.locator('#buildButton')).toBeVisible();
  await page.waitForFunction(() => window.FishingAquariumDebug.camera().y < -30);
  const bag = () => page.locator('#buildButton').click();
  const start = id => page.locator(`[data-action=place][data-id=${id}]`).click();
  await bag();
  await start('bench');
  await clickWorld(page, 200, 170);
  await expect(page.locator('#buildStatus')).toContainText('막는 위치');
  await clickWorld(page, 100, 442);
  await expect(page.locator('#buildStatus')).toContainText('막는 위치');
  await clickWorld(page, 388, 430);
  await expect(page.locator('#toast')).toContainText('설치 완료');
  const bench = (await furnitureSave(page)).placed.find(item => item.type === 'bench');
  expect(bench).toMatchObject({ tx: 12, ty: 13 });
  await clickWorld(page, 402, 435);
  await page.getByRole('button', { name: '이동', exact: true }).click();
  await page.locator('#cancelBuild').click();
  expect((await furnitureSave(page)).placed.find(item => item.uid === bench.uid)).toEqual(bench);
  await clickWorld(page, 402, 435);
  await page.getByRole('button', { name: '이동', exact: true }).click();
  await clickWorld(page, 450, 430);
  await expect(page.locator('#toast')).toContainText('이동 완료');
  expect((await furnitureSave(page)).placed.find(item => item.uid === bench.uid)).toMatchObject({ tx: 14, ty: 13 });
  await bag();
  await start('rug');
  await clickWorld(page, 420, 396);
  await expect(page.locator('#toast')).toContainText('설치 완료');
  await page.screenshot({ path: info.outputPath('furnished-aquarium.png') });
  await bag();
  await page.getByRole('button', { name: '원목 벤치 · 타일 (14, 13)' }).click();
  await page.getByRole('button', { name: '보관함으로 회수' }).click();
  expect(await furnitureSave(page)).toMatchObject({ money: 200, buildInventory: { bench: 1, rug: 0 } });
  await bag();
  await start('bench');
  await clickWorld(page, 389, 430);
  await expect(page.locator('#toast')).toContainText('설치 완료');
  const saved = await furnitureSave(page);
  expect(saved.placed.filter(item => item.type === 'bench')).toHaveLength(1);
  await page.reload();
  await expect(page.locator('#buildButton')).toBeVisible();
  expect(await furnitureSave(page)).toMatchObject({ money: 200, buildInventory: { bench: 0, rug: 0 },
    placed: saved.placed, aquarium: { displayed: { carp: 1 }, rooms: [{ x: 0, y: 0 }, { x: 1, y: 0 }] } });
});

test.describe('8.3 모바일 터치', () => {
  test.use({ viewport: { width: 760, height: 480 }, hasTouch: true, isMobile: true });
  test('이동과 가구 배치 미리보기·확정을 분리한다', async ({ page }, info) => {
    await seedFurniturePlay(page, { scene: 'aquarium', player: { x: 300, y: 430, dir: 'up' },
      buildInventory: { plant: 1 } });
    await expect(page.locator('#touchWalk')).toBeVisible();
    const left = await page.getByRole('button', { name: '왼쪽으로 이동' }).boundingBox();
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart',
      touchPoints: [{ x: left.x + left.width / 2, y: left.y + left.height / 2 }] });
    try {
      await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.player().x)).toBeLessThan(280);
    } finally { await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }

    await page.locator('#buildButton').tap();
    await page.locator('[data-action=place][data-id=plant]').tap();
    await expect(page.locator('#touchWalk')).toBeHidden();
    const point = await page.locator('canvas#worldCanvas').evaluate(canvas => {
      const camera = window.FishingAquariumDebug.camera(), rect = canvas.getBoundingClientRect();
      return { x: rect.left + (395 - camera.x) * rect.width / canvas.width,
        y: rect.top + (426 - camera.y) * rect.height / canvas.height };
    });
    await page.touchscreen.tap(point.x, point.y);
    await expect(page.locator('#buildStatus')).toContainText('한 번 더');
    expect((await furnitureSave(page)).placed ?? []).toHaveLength(0);
    await page.screenshot({ path: info.outputPath('touch-preview.png') });
    await page.touchscreen.tap(point.x, point.y);
    await expect(page.locator('#toast')).toContainText('설치 완료');
    await expect(page.locator('#touchWalk')).toBeVisible();
    expect((await furnitureSave(page)).placed).toMatchObject([{ type: 'plant' }]);
  });
});

test('8.3 저장 거절 시 가구와 골드를 변경하지 않고 개발자 재고를 격리한다', async ({ page }) => {
  await seedFurniturePlay(page, { scene: 'village', player: { x: 592, y: 236, dir: 'up' }, money: 100 });
  await clickWorld(page, 592, 208);
  await expect(page.locator('#locationText')).toContainText('원목 가구점');
  await page.keyboard.down('KeyW');
  try {
    await expect.poll(() => page.evaluate(() => window.FishingAquariumDebug.player().y)).toBeLessThan(230);
  } finally { await page.keyboard.up('KeyW'); }
  await clickWorld(page, 208, 143);
  await expect(page.locator('[data-action=buyFurniture][data-id=plant]')).toBeEnabled();
  await page.evaluate(key => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('forced quota', 'QuotaExceededError');
      return write.call(this, name, value);
    };
  }, RENEWED_SAVE);
  await page.locator('[data-action=buyFurniture][data-id=plant]').click();
  await expect(page.locator('#toast')).toContainText('저장');
  await expect(page.locator('#moneyText')).toHaveText('100G');
  expect((await furnitureSave(page)).buildInventory?.plant ?? 0).toBe(0);
  const normal = await furnitureSave(page);
  const panel = await openWorkbench(page);
  await devTab(panel, '아쿠아리움');
  await panel.getByRole('tab', { name: '테스트 아이템' }).click();
  await panel.locator('#devBuild').selectOption('bench');
  await panel.getByRole('button', { name: '테스트 지급' }).click();
  expect((await page.evaluate(key => JSON.parse(localStorage.getItem(key)), DEV82_SAVE)).buildInventory.bench).toBe(1);
  expect(await furnitureSave(page)).toEqual(normal);
});

test('8.4 관광객이 메인 수조를 지나 실제 통로로 동쪽 전시실을 관람한다', async ({page}, info)=>{
  test.setTimeout(60000);
  await page.addInitScript(key=>{
    Math.random=()=>0;
    if(localStorage.getItem(key))return;
    localStorage.setItem(key,JSON.stringify({
      version:31,scene:'aquarium',absoluteMinutes:660,player:{x:310,y:314,dir:'up'},
      story:{firstTankRepaired:true,stage:3},
      aquarium:{layoutSize:[24,16],rooms:[{x:0,y:0},{x:1,y:0}],displayed:{carp:2}},
      placed:[{uid:'east-exhibit',type:'smallTank',tx:28,ty:9,rot:0,fish:{shrimp:2}}]
    }));
  },DEV82_SAVE);
  const panel=await openWorkbench(page);
  await devTab(panel,'아쿠아리움');await devTab(panel,'관광객');
  const readout=panel.locator('#devReadout');
  await panel.getByRole('button',{name:'경로 표시 / 숨기기'}).click();
  await panel.getByRole('button',{name:'관광객 생성'}).click();
  await expect(readout).toContainText('수조: main',{timeout:12000});
  await page.screenshot({path:info.outputPath('main-view.png')});
  await panel.getByRole('button',{name:'최근 관광객 따라보기'}).click();
  await expect(readout).toContainText('목표: east-exhibit',{timeout:12000});
  await page.screenshot({path:info.outputPath('toward-east.png')});
  await expect(readout).toContainText('방: 1,0',{timeout:20000});
  await expect(readout).toContainText('수조: main, east-exhibit',{timeout:22000});
  await page.screenshot({path:info.outputPath('east-view.png')});
  await expect(readout).toContainText('leaving',{timeout:10000});
  await page.locator('[data-panel="aquarium"]').click();
  await expect(page.locator('#modalContent')).toContainText('관람 완료 1명');
  await page.screenshot({path:info.outputPath('satisfaction.png')});
});

test('8.4 04:00 만족도 보정은 완료분에만 적용하고 실패 시 재시도를 허용한다', async ({page},info)=>{
  await page.addInitScript(key=>{
    if(localStorage.getItem(key))return;
    localStorage.setItem(key,JSON.stringify({version:31,absoluteMinutes:1650,money:100,
      aquarium:{todayVisitors:6,todayTicketRevenue:30,layoutSize:[24,16],visitStats:{count:2,sum:180,tickets:10}}}));
  },DEV82_SAVE);
  const panel=await openWorkbench(page);
  await devTab(panel,'아쿠아리움');await devTab(panel,'운영');
  const button=panel.getByRole('button',{name:'04:00 정산 실행'});
  await page.evaluate(key=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===key&&window.rejectSettlement)throw new DOMException('quota','QuotaExceededError');
      return write.call(this,name,value);
    };
    window.rejectSettlement=true;
  },DEV82_SAVE);
  await button.click();
  await expect(page.locator('#moneyText')).toHaveText('100G');
  await expect(panel.getByRole('status')).toContainText('저장하지 못했습니다');
  await page.evaluate(()=>{window.rejectSettlement=false;});
  await page.waitForTimeout(1550);
  await button.click();
  await expect(page.locator('#moneyText')).toHaveText('132G');
  await expect(page.locator('#modalContent')).toContainText('완료 2명');
  await page.screenshot({path:info.outputPath('settlement.png')});
  await page.reload();
  await expect(page.locator('#moneyText')).toHaveText('132G');
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),DEV82_SAVE);
  expect(saved).toMatchObject({settlementIndex:1,lastSettlement:{net:32,completed:2,rate:120},aquarium:{visitStats:{count:0}}});
});

for(const [name,x,y,tx,ty] of [
  ['서쪽',-1,0,-14,8],['북쪽',0,-1,11,-8],['남쪽',0,1,11,24]
]){
  test(`8.4 관광객이 ${name} 전시실의 실제 수조에 도착한다`, async ({page})=>{
    test.setTimeout(40000);
    await page.addInitScript(({key,x,y,tx,ty})=>{
      Math.random=()=>.52;
      localStorage.setItem(key,JSON.stringify({version:31,scene:'aquarium',absoluteMinutes:660,
        player:{x:299,y:354,dir:'up'},story:{firstTankRepaired:true,stage:3},
        aquarium:{layoutSize:[24,16],rooms:[{x:0,y:0},{x,y}]},
        placed:[{uid:'outer-tank',type:'smallTank',tx,ty,rot:0,fish:{shrimp:2}}]}));
    },{key:DEV82_SAVE,x,y,tx,ty});
    const panel=await openWorkbench(page);
    await devTab(panel,'아쿠아리움');await devTab(panel,'관광객');
    await panel.getByRole('button',{name:'관광객 생성'}).click();
    await expect(panel.locator('#devReadout')).toContainText(`방: ${x},${y} · 수조: outer-tank`,{timeout:31000});
  });
}

test('8.4 일반 모바일 플레이에서 관광객을 터치해 대화한다', async ({browser},info)=>{
  const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:760,height:480}});
  try{
    const page=await ctx.newPage();
    await page.addInitScript(key=>{
      Math.random=()=>0;
      localStorage.setItem(key,JSON.stringify({version:31,scene:'aquarium',absoluteMinutes:660,
        player:{x:170,y:401,dir:'up'},story:{firstTankRepaired:true,stage:3},
        aquarium:{layoutSize:[24,16],isOpen:true,displayed:{carp:3}}}));
      const original=CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect=function(...args){
        if(this.canvas.id==='worldCanvas'&&this.fillStyle==='#d98b70'){
          const transform=this.getTransform(), bounds=this.canvas.getBoundingClientRect();
          window.touchVisitor={x:bounds.x+transform.e*bounds.width/this.canvas.width,
            y:bounds.y+transform.f*bounds.height/this.canvas.height};
        }
        return original.apply(this,args);
      };
    },RENEWED_SAVE);
    await page.goto(RENEWED+'&developer=1');
    await page.waitForFunction(()=>window.touchVisitor);
    const point=await page.evaluate(()=>window.touchVisitor);
    await page.touchscreen.tap(point.x,point.y);
    await expect(page.locator('.dialogue-name')).toHaveText('생물 애호가');
    await expect(page.locator('.dialogue-text')).not.toContainText('민물새우');
    await expect(page.locator('#developerTools')).toBeHidden();
    await page.screenshot({path:info.outputPath('mobile-dialogue.png')});
  }finally{await ctx.close();}
});

test('8.4.1 보유한 방의 중앙 통로와 기존 전시 생물을 함께 복구한다',async({page},info)=>{
  await seedFurniturePlay(page,{scene:'aquarium',player:{x:660,y:256,dir:'right'},
    aquarium:{layoutSize:[24,16],rooms:[{x:0,y:0},{x:1,y:0},{x:-1,y:0},{x:0,y:-1},{x:0,y:1}],displayed:{carp:2}},
    placed:[{uid:'old-center-tank',type:'smallTank',tx:21,ty:8,fish:{shrimp:2}}]});
  const geometry=await page.evaluate(()=>{
    const stand=window.FishingAquariumDebug.canStand;
    return {east:stand(768,256),west:stand(0,256),north:stand(384,0),south:stand(384,512),
      behindTank:stand(384,80),oldEast:stand(768,416)};
  });
  expect(geometry).toEqual({east:true,west:true,north:true,south:true,behindTank:true,oldEast:false});
  await page.screenshot({path:info.outputPath('centered-east-corridor.png')});
  await walkRoomAxis(page,'KeyD','x',800,1);
  await expect(page.locator('#locationText')).toContainText('방 (1, 0)');
  await page.locator('[data-panel="aquarium"]').click();
  await page.locator('#modalClose').click();
  const saved=await furnitureSave(page);
  expect(saved.placed.find(item=>item.uid==='old-center-tank')).toMatchObject({type:'smallTank',fish:{shrimp:2}});
  expect(saved.placed[0].tx).not.toBe(21);
  expect(saved.aquarium.displayed).toEqual({carp:2});
});

for(const [name,x,y,doorY] of [
  ['원목 가구점',592,236,207],['마르코 상점',553,438,380],['로한 집',280,374,313]
]){
  test(`8.4.1 ${name} 직접 입장과 키보드 자동 퇴장`,async({page},info)=>{
    await seedFurniturePlay(page,{scene:'village',player:{x,y,dir:'up'}});
    await expect(page.locator('#locationText')).toContainText('리뉴얼');
    await page.waitForTimeout(450);
    await expect(page.locator('#locationText')).toContainText('리뉴얼');
    await clickWorld(page,x,doorY);
    const scene=name==='마르코 상점'?'shop':'home';
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe(scene);
    await page.waitForTimeout(450);
    await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe(scene);
    await page.screenshot({path:info.outputPath('inside-before-exit.png')});
    await page.keyboard.down('KeyS');
    try{
      await expect.poll(()=>page.evaluate(()=>window.FishingAquariumDebug.viewport().scene)).toBe('village');
    }finally{await page.keyboard.up('KeyS');}
    await page.waitForTimeout(300);
    await page.screenshot({path:info.outputPath('outside-after-exit.png')});
    expect(await page.evaluate(()=>{
      const d=window.FishingAquariumDebug,p=d.player();return d.canStand(p.x,p.y);
    })).toBe(true);
  });
}

test('8.4.1 모바일 터치 아쿠아리움 자동 퇴장 및 전체 도감',async({browser},info)=>{
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:760,height:480}});
  try{
    const page=await context.newPage();
    await seedFurniturePlay(page,{scene:'aquarium',player:{x:144,y:416,dir:'down'}});
    await expect(page.locator('#locationText')).toContainText('아쿠아리움');
    const down=await page.getByRole('button',{name:'아래로 이동'}).boundingBox();
    const pointer=await context.newCDPSession(page);
    await pointer.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:down.x+down.width/2,y:down.y+down.height/2}]});
    try{await expect(page.locator('#locationText')).toContainText('리뉴얼');}
    finally{await pointer.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    await page.locator('[data-panel="codex"]').tap();
    const cards=page.locator('[data-codex-number]');
    await expect(cards).toHaveCount(14);
    const fits=await cards.evaluateAll(tiles=>tiles.every(tile=>{
      const box=tile.getBoundingClientRect();
      return box.top>=0&&box.bottom<=innerHeight&&box.width>=44&&box.height>=44;
    }));
    expect(fits).toBe(true);
    await page.screenshot({path:info.outputPath('mobile-codex.png')});
  }finally{await context.close();}
});

test('8.4.1 마을의 작은 꽃과 풀은 캐릭터보다 먼저 그리며 밤에 광원을 합성한다',async({page},info)=>{
  await page.addInitScript(()=>{
    window.worldDraws=[];
    const ctx=CanvasRenderingContext2D.prototype;
    const clear=ctx.clearRect,draw=ctx.drawImage;
    ctx.clearRect=function(...args){
      if(this.canvas.id==='worldCanvas')window.worldDraws=[];
      return clear.apply(this,args);
    };
    ctx.drawImage=function(image,...args){
      if(this.canvas.id==='worldCanvas'){
        const id=image.src?.match(/\/(renewed-flower|renewed-grass-tuft|renewed-lamp|player)\.png/)?.[1];
        if(id)window.worldDraws.push(id);
        if(image instanceof HTMLCanvasElement&&image.width===64&&image.height===64)
          window.worldDraws.push(this.globalCompositeOperation);
      }
      return draw.call(this,image,...args);
    };
  });
  const panel=await openWorkbench(page);
  const frames=()=>page.evaluate(()=>window.worldDraws);
  await expect.poll(frames).toEqual(expect.arrayContaining(['renewed-flower','renewed-grass-tuft','renewed-lamp','player']));
  const day=await frames();
  expect(day).not.toContain('screen');
  for(const kind of ['renewed-flower','renewed-grass-tuft'])expect(day.lastIndexOf(kind)).toBeLessThan(day.indexOf('player'));
  await page.screenshot({path:info.outputPath('village-day.png')});
  await devTab(panel,'환경 설정');await devTab(panel,'시간');
  await panel.locator('#devTime').fill('21:00');
  await panel.getByRole('button',{name:'시간 적용'}).click();
  await expect.poll(frames).toContain('screen');
  const night=await frames();
  expect(night.indexOf('screen')).toBeGreaterThan(night.indexOf('player'));
  await page.screenshot({path:info.outputPath('village-night.png')});
});

test('8.4.1 버스 시각 크기와 충돌이 함께 확대되고 기존 정류장 안내를 연다',async({page},info)=>{
  await seedFurniturePlay(page,{scene:'village',player:{x:316,y:218,dir:'up'}});
  const bus=await page.evaluate(async()=>{
    const map=await window.FishingAquariumMap.fetchRenewedVillage();
    return map.scenes.village.objects.find(o=>o.asset==='bus');
  });
  expect(bus).toMatchObject({w:133,h:75,collision:{w:121,h:39}});
  const points=await page.evaluate(({x,y,w,h})=>{
    const canStand=window.FishingAquariumDebug.canStand;
    return [canStand(x+w/2,y+h-13),canStand(x+w/2,y+h+23)];
  },bus);
  expect(points).toEqual([false,true]);
  await clickWorld(page,bus.x+bus.w/2,bus.y+bus.h/2);
  await expect(page.locator('#toast')).toContainText('현재 운행하는 노선이 없습니다');
  await page.screenshot({path:info.outputPath('bus.png')});
});
