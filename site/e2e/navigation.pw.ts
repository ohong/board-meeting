import { expect, test } from 'playwright/test';
import { DEMO_QUESTION } from '../lib/board-data';

test.beforeEach(async ({ page }) => {
  // The links worked before hydration and failed once Vinext handled clicks.
  await page.goto('/', { waitUntil: 'networkidle' });
});

test('open the board with Enter and return with Back', async ({ page }) => {
  const build = page.getByRole('link', { name: 'Build your board' }).first();
  await build.press('Enter');
  await expect(page).toHaveURL('/board');
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(build).toBeVisible();
});

test('an adviser link seats that adviser and the wordmark returns home', async ({
  page,
}) => {
  await page
    .getByRole('link', { name: 'Build a board with Daniel Ek' })
    .click();
  await expect(page).toHaveURL('/board?adviser=daniel-ek');
  await expect(
    page.getByRole('button', { name: 'Remove Daniel Ek', pressed: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Boardroom home' }).click();
  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('link', { name: 'Try this meeting' }),
  ).toBeVisible();
});

test.describe('phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test('tap through to the sample brief', async ({ page }) => {
    await page.getByRole('link', { name: 'Try this meeting' }).tap();
    await expect(page).toHaveURL('/board?sample=pricing');
    await expect(page.getByLabel('Decision question')).toHaveValue(
      DEMO_QUESTION,
    );
  });
});
