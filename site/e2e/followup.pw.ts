import { expect, test } from 'playwright/test';
import { downloadFiles, openBrief, readout } from './meeting';

for (const size of [3, 6]) {
  test(`follow up on question two with the same ${size} advisers`, async ({
    page,
  }) => {
    const turns = await openBrief(page);
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true });
    const question = page.getByLabel('Decision question');
    const context = page.getByLabel('What the board should know');
    const lineup = () =>
      page
        .locator('section img')
        .evaluateAll((images) =>
          images.map((image) => image.getAttribute('src')),
        );

    if (size === 6) {
      await button('Back to board').click();
      for (const name of ['Micky Malka', 'Sam Altman', 'Michael Ovitz']) {
        await button('Seat ' + name).click();
      }
      await button('Brief the board').click();
    }
    const originalBoard = await lineup();
    expect(originalBoard).toHaveLength(size);
    await question.fill('Should we replace the free plan?');
    await context.fill('Private context for the first meeting.');
    await button('Start text meeting').click();
    await button('End meeting').click();
    const discuss = button('Discuss with this board');
    await expect(discuss).toHaveCount(2);
    const original = await downloadFiles(page);
    expect(original['board-meeting-readout.md']).toContain(
      'Should we replace the free plan?',
    );
    const completed = turns.length;

    await discuss.nth(1).click();
    await expect(question).toHaveValue(readout.openQuestions[1]);
    await expect(context).toHaveValue('');
    expect(await lineup()).toEqual(originalBoard);
    await question.fill('Discard this edit');
    await context.fill('Discard this context');
    await button('Back to readout').click();
    expect(await downloadFiles(page)).toEqual(original);

    await discuss.nth(1).click();
    await expect(question).toHaveValue(readout.openQuestions[1]);
    await expect(context).toHaveValue('');
    const edited = 'Which Montréal teams should we invite?';
    await question.fill(edited);
    await context.fill('Start with five teams.');
    expect(turns).toHaveLength(completed);

    await button('Start text meeting').click();
    await expect(button('End meeting')).toBeEnabled();
    const openings = turns.slice(completed);
    expect(openings).toHaveLength(size);
    expect(new Set(openings.map((turn) => turn.memberId))).toEqual(
      new Set(turns.slice(0, size).map((turn) => turn.memberId)),
    );
    expect(turns[0].transcript).toEqual([
      { kind: 'system', speaker: 'Boardroom', text: expect.any(String) },
    ]);
    for (const turn of openings) {
      expect(turn.capability).toBe('formOpeningPosition');
      expect(turn.briefing).toEqual({
        question: edited,
        context: 'Start with five teams.',
      });
      expect(turn.transcript).toEqual(turns[0].transcript);
    }
  });
}
