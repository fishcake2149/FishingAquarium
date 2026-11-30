const { test, expect } = require('@playwright/test');

const SAVE_KEY = 'fishingAquarium_v31';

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
    story:{stage:2,firstTankRepaired:true}, aquarium:{displayed:{crucian:2,shrimp:1}}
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
});

test('마을에서 상점에 들어가 계산대를 이용한다', async ({ page }) => {
  await page.addInitScript(key => localStorage.setItem(key, JSON.stringify({
    version:31, absoluteMinutes:540, player:{x:1392,y:1285,dir:'up'}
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

async function openDeterministicFishing(page, randomValue) {
  await page.addInitScript(({ key, value, randomValue: fixedRandom }) => {
    Math.random = () => fixedRandom;
    localStorage.setItem(key, JSON.stringify(value));
  }, {
    key: SAVE_KEY,
    randomValue,
    value: {
      version: 31,
      absoluteMinutes: 480,
      weather: 'sunny',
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
