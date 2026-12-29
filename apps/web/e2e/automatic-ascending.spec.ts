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

test('ends a slow run by itself, asks nothing in the next one and leaves the cases', async ({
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
	await expect(page.getByRole('status').filter({ hasText: 'A new run begins' })).toBeVisible();
	await expect(dialog).toBeHidden();
	await expect(ask).toBeHidden();

	await page.goto('/#team/recruits');
	await page.getByRole('button', { name: 'Sign all 5' }).click();
	await page.goto('/#team/cups');
	const enter = page.getByRole('button', { name: /^Enter for/ });
	for (let second = 0; second < 120 && !(await enter.isEnabled()); second++) {
		await page.clock.runFor(1000);
	}
	await enter.click();

	// The next team wins a cup. The player may ascend again, but isn't asked.
	await page.clock.runFor(5 * MINUTE);
	await expect(ask).toBeVisible();
	await expect(dialog).toBeHidden();

	await page.goto('/#cases');
	await expect(page.getByRole('region', { name: 'Opened by the Coach' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Open case' })).toBeVisible();
});

test('forgets nothing the Coach opened, because he opens none', async ({ page }) => {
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
	await expect(page.getByRole('region', { name: 'Opened by the Coach' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Open case' })).toBeVisible();

	await page.goto('/#settings');
	await page.getByLabel('Save text').fill(otherGame);
	page.once('dialog', (dialog) => void dialog.accept());
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByText('Save imported.')).toBeVisible();
	await page.goto('/#cases');
	await expect(page.getByRole('button', { name: 'Open case' })).toBeVisible();
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 360, height: 740 } });

	test('keeps the ascend dialog closed and leaves the cases waiting', async ({ page }) => {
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
		await expect(page.getByRole('region', { name: 'Opened by the Coach' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Open case' })).toBeVisible();
	});
});
