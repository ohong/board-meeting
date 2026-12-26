import { readFile } from 'node:fs/promises';
import { expect, type Page } from 'playwright/test';
import type { BoardReadout, BoardRuntimeRequest } from '../lib/board-runtime';

export const readout: BoardReadout = {
  headline: 'Run a small pilot.',
  recommendation: 'Keep the free plan for existing teams.',
  divided: false,
  agreement: ['Protect referrals.'],
  tensions: ['Conversion could rise while referrals fall.'],
  assumptions: ['A month is enough to measure referrals.'],
  options: ['Test the trial with new teams.'],
  openQuestions: ['When should we stop?', 'Which teams should we invite?'],
  nextActions: ['Recruit five teams.'],
};

export async function openBrief(page: Page, { failReadout = false } = {}) {
  const turns: BoardRuntimeRequest[] = [];
  await page.route('**/api/live', (route) =>
    route.fulfill({ json: { available: false, text: true } }),
  );
  await page.route('**/api/board-turn', (route) => {
    const turn: BoardRuntimeRequest = route.request().postDataJSON();
    turns.push(turn);
    if (turn.capability === 'readout' && failReadout) {
      return route.fulfill({
        status: 502,
        json: { ok: false, error: 'Readout unavailable.' },
      });
    }
    const result =
      turn.capability === 'readout'
        ? readout
        : {
            text: turn.prompt
              ? `Consider ${turn.prompt}`
              : 'Keep Québec in the pilot.',
          };
    return route.fulfill({ json: { ok: true, result } });
  });
  await page.goto('/board?sample=pricing');
  await expect(
    page.getByRole('button', { name: 'Start text meeting' }),
  ).toBeVisible();
  return turns;
}

export async function downloadFiles(page: Page) {
  const files: Record<string, string> = {};
  const buttons = page.getByRole('button', { name: /^Download/ });
  await expect(buttons.first()).toBeVisible();
  for (const button of await buttons.all()) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      button.click(),
    ]);
    files[file.suggestedFilename()] = await readFile(await file.path(), 'utf8');
  }
  return files;
}
