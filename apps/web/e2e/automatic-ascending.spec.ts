import { exportSave, serializeGame } from '@cscremental/save';
import { createGameState, num } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { expect, test } from './test.ts';

const MINUTE = 60_000;

/** One second before winning a cup that took over 8 minutes, with everyone at the top rank. */
function lateRun(): string {
	const { run, permanent, session } = createGameState('automatic');
	const recruits = Object.fromEntries(
		Object.entries(samples.lateGame.run.recruits).map(([seat, recruit]) => [
			seat,
			{ ...recruit, caliber: 3000 },
		]),
	) as typeof run.recruits;
	return serializeGame(
		{
			run: {
				...run,
				tick: 20_000,
				startCircuit: 45,
				circuit: 45,
				circuitStartTick: 10_000,
				cupsWon: 8,
				activeCup: { elapsedTicks: 590 },
				recruits,
			},
			permanent: {
				...permanent,
				ascensions: 1,
				bestCircuit: 45,
				coachUnlocked: true,
				coachEnabled: true,
				subOutUnlocked: true,
				renown: num(1000),
				unopenedCases: { 'warmup-case': 2 },
				// Strong enough to skip Circuit 1, so that the next run wins a cup within minutes.
				treeLevels: { 'team-income': 60 },
			},
			session,
		},
		Date.parse('2027-01-01T12:00:00Z'),
	);
}

test('ends a slow run by itself, asks nothing in the next one and shows what the Coach opened', async ({
	page,
}) => {
	await page.addInitScript((save) => {
		localStorage.setItem('cscremental/save', save);
		sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, lateRun());
	await page.goto('/#tree');
	await page.locator('[data-node="automatic-ascending"]:visible').click();
	const panel = page.getByRole('region', { name: 'Selected node' });
	await panel.getByRole('button', { name: /^Buy / }).click();
	await expect(page.getByRole('status').filter({ hasText: 'bought' })).toBeVisible();

	// The run ends while the player is being asked about it.
	await page.goto('/#team/cups');
	const ask = page.getByRole('button', { name: 'See what you lose and keep' });
	const dialog = page.getByRole('dialog', { name: 'Ascend and start a new run?' });
	await ask.click();
	await expect(dialog).toBeVisible();
	await page.clock.runFor(3000);
	// The Coach countdown is also a status while a new team is waiting to be signed.
	await expect(page.getByRole('status').filter({ hasText: 'A new run begins' })).toBeVisible();
	await expect(dialog).toBeHidden();
	await expect(ask).toBeHidden();

	// The Coach signs the next team, and it wins a cup. The player may ascend again, but isn't asked.
	await page.clock.runFor(5 * MINUTE);
	await expect(ask).toBeVisible();
	await expect(dialog).toBeHidden();

	await page.goto('/#cases');
	const summary = page.getByRole('region', { name: 'Opened by the Coach' });
	await expect(summary).toContainText('3 cases');
	await page.goto('/#team/cups');
	await page.goto('/#cases');
	await expect(summary).toBeVisible();
	await page.getByRole('button', { name: 'Got it' }).click();
	await expect(summary).toBeHidden();
	await page.goto('/#team/cups');
	await page.goto('/#cases');
	await expect(page.getByRole('heading', { name: 'Warmup Case' })).toBeVisible();
	await expect(summary).toBeHidden();
});

test('forgets what the Coach opened in a game that an import replaced', async ({ page }) => {
	const otherGame = exportSave(lateRun());
	await page.addInitScript((save) => {
		localStorage.setItem('cscremental/save', save);
		sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, lateRun());
	await page.goto('/#tree');
	await page.locator('[data-node="automatic-ascending"]:visible').click();
	await page
		.getByRole('region', { name: 'Selected node' })
		.getByRole('button', { name: /^Buy / })
		.click();
	await page.clock.runFor(3000);
	await page.goto('/#cases');
	const summary = page.getByRole('region', { name: 'Opened by the Coach' });
	await expect(summary).toContainText('3 cases');

	await page.goto('/#settings');
	await page.getByLabel('Save text').fill(otherGame);
	page.once('dialog', (dialog) => void dialog.accept());
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByText('Save imported.')).toBeVisible();
	await page.goto('/#cases');
	await expect(page.getByRole('button', { name: 'Open all 2' })).toBeVisible();
	await expect(summary).toHaveCount(0);
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 360, height: 740 } });

	test('keeps the ascend dialog closed and shows the Coach summary', async ({ page }) => {
		await page.addInitScript((save) => {
			localStorage.setItem('cscremental/save', save);
			sessionStorage.setItem('cscremental/title-seen', 'yes');
		}, lateRun());
		await page.goto('/#tree');
		await page.getByRole('button', { name: /^Team/ }).click();
		await page.locator('[data-node="automatic-ascending"]:visible').click();
		await page
			.getByRole('region', { name: 'Selected node' })
			.getByRole('button', { name: /^Buy / })
			.click();
		await page.goto('/#team/cups');
		const dialog = page.getByRole('dialog', { name: 'Ascend and start a new run?' });
		await page.getByRole('button', { name: 'See what you lose and keep' }).click();
		await expect(dialog).toBeVisible();
		await page.clock.runFor(3000);
		await expect(dialog).toBeHidden();
		await page.goto('/#cases');
		await expect(page.getByRole('region', { name: 'Opened by the Coach' })).toContainText(
			'3 cases',
		);
	});
});
