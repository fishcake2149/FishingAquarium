const { test, expect } = require('@playwright/test');

const SAVE_KEY = 'fishingAquarium_v31';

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

  await page.locator('#worldCanvas').click({ position: { x: 640, y: 386 } });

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
