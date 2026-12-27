import { expect, type Page, test } from '@playwright/test';

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png`, fullPage: true });

/** Opens the sample class's activity as one of its members. */
async function openClass(page: Page, viewer: string): Promise<void> {
  await page.goto(`?sample=feedback&as=${viewer}#/`);
  await page.locator('main a.card').first().click();
  await page.locator('main a.card[href*="/feedback/"]').click();
  await expect(topic(page, 'How is the pace?')).toBeVisible();
}
const topic = (page: Page, prompt: string) => page.getByRole('region', { name: prompt });

test('a student answers, raises a hand and lowers it', async ({ page }) => {
  await openClass(page, 'sam');
  const reading = topic(page, 'Did you do the reading?');
  await reading.getByRole('button', { name: 'No' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Give this answer' }).click();
  await expect(reading).toContainText('Your answer: No');
  await expect(reading.getByRole('button')).toHaveCount(0);

  const pace = topic(page, 'How is the pace?');
  await pace.getByRole('button', { name: '1 of 5' }).click();
  await expect(pace).toContainText('6 answers');
  await pace.getByRole('button', { name: '5 of 5' }).click();
  await expect(pace.getByRole('button', { name: '5 of 5' })).toHaveAttribute('aria-pressed', 'true');
  await expect(pace).toContainText('6 answers');
  await expect(pace).not.toContainText('Sam');

  const question = topic(page, 'Do you have a question?');
  await question.getByRole('button', { name: 'Raise my hand' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('Why?');
  await page.getByRole('dialog').getByRole('button', { name: 'Raise my hand' }).click();
  await expect(question).toContainText('2 hands up');
  await shot(page, 'student');
  await question.getByRole('button', { name: 'Lower my hand' }).click();
  await expect(question).toContainText('1 hand up');
});

test('the teacher adds, rewords and closes a topic', async ({ page }) => {
  await openClass(page, 'rivera');
  await shot(page, 'teacher');
  await page.getByRole('link', { name: 'Add a topic' }).click();
  await page.getByText('Choice', { exact: true }).click();
  await page.getByLabel('Question').fill('Which next?');
  await page.getByLabel('Choices').fill('Maps\nTime');
  await shot(page, 'new-topic');
  await page.getByRole('button', { name: 'Add the topic' }).click();
  const added = topic(page, 'Which next?');
  await expect(added).toContainText('No answers yet');
  await added.getByRole('button', { name: 'Manage' }).click();
  await page.getByRole('button', { name: 'Change the wording' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('What next?');
  await page.getByRole('button', { name: 'Save' }).click();
  await topic(page, 'What next?').getByRole('button', { name: 'Manage' }).click();
  await page.getByRole('button', { name: 'Close the topic' }).click();
  await expect(topic(page, 'What next?')).toContainText('Closed');
});

test('the presentation view shows only what is picked, and names only when asked', async ({ page }) => {
  await openClass(page, 'rivera');
  await page.locator('header a.wide').click();
  await page.getByRole('checkbox', { name: 'Did you do the reading?' }).check();
  await page.getByRole('button', { name: 'Presentation view' }).click();
  await expect(topic(page, 'Did you do the reading?')).toBeVisible();
  await expect(page.getByRole('region')).toHaveCount(1);
  await expect(page.locator('main')).not.toContainText('Diego');
  await page.getByRole('button', { name: 'Choose topics' }).click();
  await page.getByRole('checkbox', { name: 'How is the pace?' }).check();
  await page.getByLabel('Show names').check();
  await page.getByRole('button', { name: 'Presentation view' }).click();
  await expect(page.locator('main')).toContainText('Diego');
  await shot(page, 'present-feedback');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Add a topic' })).toBeVisible();
});
