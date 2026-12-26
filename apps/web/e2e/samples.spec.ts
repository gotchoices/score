import { expect, type Page, test } from '@playwright/test';

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png` });

/** Opens a sample game and goes to its score sheet. */
async function openSheet(page: Page, sample: string, viewer = 'bob'): Promise<void> {
  await page.goto(`?sample=${sample}&as=${viewer}#/`);
  await page.locator('main a.card').first().click();
  await page.locator('main a.card[href*="/game/"]').first().click();
  await expect(page.getByRole('table')).toBeVisible();
}

test('a first visit asks for a name, then lists strands', async ({ page }) => {
  await page.goto('?sample=none#/');
  await expect(page.getByRole('textbox')).toBeVisible();
  await shot(page, 'welcome');
  await page.getByRole('textbox').fill('Bob');
  await page.keyboard.press('Enter');
  await expect(page.locator('header h1')).toBeVisible();
  await shot(page, 'strands');
});

test('scores are entered from the keyboard, round after round', async ({ page }) => {
  await openSheet(page, 'newGame');
  const next = page.locator('footer button');
  await next.focus();
  for (const points of ['12', '-5']) {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.type(points);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(next).toBeFocused();
  }
  await expect(page.getByRole('button', { name: /Bob.*-5/ })).toBeVisible();
  await expect(page.locator('th.mine .total').first()).toContainText('7');
  await shot(page, 'keyboard');
});

test('a score can be opened, changed, and looked up in its history', async ({ page }) => {
  await openSheet(page, 'corrected');
  await shot(page, 'sheet');
  await page.locator('td.mine button').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('ol li').first()).toBeVisible();
  await shot(page, 'details');
  await dialog.locator('.button.primary').click();
  await page.getByRole('dialog').getByRole('textbox').fill('33');
  await page.keyboard.press('Enter');
  await expect(page.locator('td.mine button').filter({ hasText: '33' })).toBeVisible();
});

test('the menu leads to players, and a stand-in can be added', async ({ page }) => {
  await openSheet(page, 'withStandIn');
  await page.locator('header button.menu').click();
  await shot(page, 'menu');
  await page.getByRole('dialog').getByRole('link').first().click();
  await page.locator('input').fill('Aunt May');
  await page.keyboard.press('Enter');
  await expect(page.locator('.card', { hasText: 'Aunt May' })).toBeVisible();
  await shot(page, 'players');
});

test('the presentation view has the scores and no controls', async ({ page }) => {
  await openSheet(page, 'fridayRummy');
  await page.locator('header a.wide').click();
  await expect(page.locator('.large table')).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
  await shot(page, 'present');
  await page.keyboard.press('Escape');
  await expect(page.locator('footer')).toBeVisible();
});

test('a large game scrolls inside the sheet, on a phone-sized screen too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await openSheet(page, 'largeGame', 'player-3');
  await expect(page.getByRole('rowheader', { name: '31' })).toBeInViewport();
  await shot(page, 'phone');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a cadron is added from its code once approved', async ({ page }) => {
  await page.goto('?sample=newGame#/settings/cadrons');
  await page.getByRole('textbox').fill('nonsense');
  await page.locator('form button').click();
  await expect(page.locator('.banner.warning')).toBeVisible();
  await page.getByRole('textbox').fill('sereus-join:1.sample');
  await page.locator('form button').click();
  await page.locator('dialog .button.primary').click();
  await expect(page.locator('.card', { hasText: 'home.example.org' })).toBeVisible();
  await shot(page, 'cadrons');
});
