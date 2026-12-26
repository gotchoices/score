import { type Browser, expect, type Page, test } from '@playwright/test';

/** A person with a browser of their own. */
async function person(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', error => console.log(`[${name}] ${error.message}`));
  await page.goto('/');
  await page.getByRole('textbox').fill(name);
  await page.keyboard.press('Enter');
  return page;
}

const enter = async (page: Page, points: string) => {
  await page.locator('footer button').click();
  await page.getByRole('dialog').getByRole('textbox').fill(points);
  await page.keyboard.press('Enter');
};

test('two browsers play a game, and one comes back to it', async ({ browser }) => {
  const started = Date.now();
  const log = (what: string) => console.log(`${test.info().project.name} ${((Date.now() - started) / 1000).toFixed(1)}s ${what}`);
  const ann = await person(browser, 'Ann');
  await ann.goto('/#/new');
  await ann.getByRole('textbox').fill('Friday cards');
  await expect(async () => {
    await ann.locator('form button').click();
    await expect(ann.locator('.code svg')).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  log('strand started, with a code');

  // The link as it is written in the code, opened in this app rather than on the site.
  const link = await ann.evaluate(async () => {
    let text = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { text = t; } } });
    document.querySelector<HTMLButtonElement>('main .button.primary')!.click();
    await new Promise(resolve => setTimeout(resolve, 200));
    return text;
  });
  expect(link).toContain('https://sereus.org/score/invite#');

  const bob = await (await browser.newContext()).newPage();
  await bob.goto(`/#${link.split('#')[1]}`);
  await bob.getByRole('textbox').fill('Bob');
  await bob.keyboard.press('Enter');
  await expect(bob).toHaveURL(/#\/s\/[^/]+$/, { timeout: 60_000 });
  log('Bob joined');
  expect(bob.url()).not.toContain(link.split('#')[1]!.slice(0, 20));

  await ann.goto('/#/');
  await ann.locator('main a.card').click();
  await expect(ann.locator('main')).toContainText('Bob', { timeout: 40_000 });
  await ann.locator('main a.button.primary').click();
  await ann.getByRole('textbox').first().fill('Rummy');
  await ann.locator('form button').click();
  await enter(ann, '12');
  await bob.locator('main a.card[href*="/game/"]').click({ timeout: 40_000 });
  await enter(bob, '30');
  await expect(ann.getByRole('button', { name: /Bob.*30/ })).toBeVisible({ timeout: 40_000 });
  await expect(bob.getByRole('button', { name: /Ann.*12/ })).toBeVisible({ timeout: 40_000 });
  log('each has the other\'s score');

  await bob.reload();
  await expect(bob.getByRole('button', { name: /Bob.*30/ })).toBeVisible({ timeout: 40_000 });
  log('Bob is back after a reload');
  await enter(bob, '7');
  await expect(ann.getByRole('button', { name: /Bob.*7/ })).toBeVisible({ timeout: 40_000 });
  log('and his next score arrived');

  // A second tab in the same browser waits for the person to choose it.
  const second = await bob.context().newPage();
  await second.goto('/');
  await second.locator('.button.primary').click();
  await expect(second.locator('main a.card')).toBeVisible({ timeout: 40_000 });
  await expect(bob.locator('main.start .button')).toBeVisible();
  log('a second tab took over');
});
