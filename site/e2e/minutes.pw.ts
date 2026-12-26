import { expect, test, type Page } from 'playwright/test';
import { downloadFiles, openBrief, readout } from './meeting';

async function recordMinutes(page: Page) {
  await page.getByRole('button', { name: 'Start text meeting' }).click();
  const composer = page.getByLabel('Add context or call on someone');
  // Five opening entries plus fourteen exchanges put the first entry outside the readout.
  for (let i = 1; i <= 14; i++) {
    await composer.fill(`proposal ${i}`);
    await composer.press('Enter');
    await expect(page.getByText(`${5 + i * 2} entries`)).toBeVisible();
  }
  const files = await downloadFiles(page);
  const entries = files['board-meeting-minutes.txt'].split('\n\n');
  expect(entries).toHaveLength(33);
  expect(entries[0]).toContain('Boardroom: The chair opened the agenda.');
  expect(entries[1]).toContain('Keep Québec in the pilot.');
  expect(entries.at(-1)).toContain('Consider proposal 14');
  return files;
}

test('a long URL cannot push the readout downloads behind the board', async ({
  page,
}) => {
  const question =
    'Should we approve the proposal at https://example.test/plan/' +
    '0123456789'.repeat(9) +
    '?';
  const turns = await openBrief(page);
  await page.getByLabel('Decision question').fill(question);
  const original = await recordMinutes(page);
  await page.getByRole('button', { name: 'End meeting' }).click();
  await expect(
    page.getByRole('heading', { name: readout.headline }),
  ).toBeVisible();
  expect(turns.at(-1)?.transcript).toHaveLength(32);
  const requestCount = turns.length;
  for (const width of [1024, 1080, 390]) {
    await page.setViewportSize({ width, height: 768 });
    await page
      .getByRole('button', { name: 'Share readout' })
      .click({ trial: true });
    const files = await downloadFiles(page);
    expect(files['board-meeting-readout.md']).toContain(question);
    expect(files['board-meeting-minutes.txt']).toBe(
      original['board-meeting-minutes.txt'],
    );
    expect(files['board-meeting-minutes.txt']).not.toContain(question);
  }
  expect(turns).toHaveLength(requestCount);
});

test('minutes survive a failed readout beyond its 32-entry window', async ({
  page,
}) => {
  const turns = await openBrief(page, { failReadout: true });
  const original = await recordMinutes(page);
  await page.getByRole('button', { name: 'End meeting' }).click();
  await expect(page.getByText('Readout unavailable.')).toBeVisible();
  expect(turns.at(-1)?.transcript).toHaveLength(32);
  const requestCount = turns.length;
  expect(await downloadFiles(page)).toEqual(original);
  expect(turns).toHaveLength(requestCount);
});
