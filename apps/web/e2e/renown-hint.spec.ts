import { serializeGame } from '@cscremental/save';
import { createGameState, num, RENOWN_BUILD_UP, TICKS_PER_SECOND } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { expect, test } from './test.ts';

const HINT =
	'The Renown payout is full. If you check in every minute or so, ascending now is faster than staying in this run.';

/** A later run, 10 seconds of play before its Renown payout is full, with a long cup going on. */
function almostFull(): string {
	const { run, permanent, session } = createGameState('renown-hint');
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
				tick: (RENOWN_BUILD_UP.fullSeconds - 10) * TICKS_PER_SECOND,
				startCircuit: 45,
				circuit: 46,
				cupsWon: 8,
				activeCup: { elapsedTicks: 0 },
				recruits,
			},
			permanent: {
				...permanent,
				ascensions: 1,
				bestCircuit: 45,
				coachUnlocked: true,
				subOutUnlocked: true,
				renown: num(1000),
			},
			session,
		},
		Date.parse('2027-01-01T12:00:00Z'),
	);
}

for (const [device, viewport] of Object.entries({
	'a desktop': { width: 1280, height: 800 },
	'a phone': { width: 360, height: 740 },
})) {
	test.describe(`on ${device}`, () => {
		test.use({ viewport });

		test('says when the Renown payout is full, until the player ascends', async ({ page }) => {
			await page.addInitScript((save) => {
				localStorage.setItem('cscremental/save', save);
				sessionStorage.setItem('cscremental/title-seen', 'yes');
			}, almostFull());
			await page.goto('/#team/cups');
			const panel = page.getByRole('region', { name: 'Ascension' });
			const hint = panel.getByRole('status');
			const jumps = page.getByRole('navigation', { name: 'On this page' });
			await page.clock.runFor(5000);
			await expect(panel.getByRole('button', { name: 'See what you lose and keep' })).toBeVisible();
			await expect(hint).toBeEmpty();

			await page.clock.runFor(6000);
			await expect(hint).toHaveText(HINT);
			await expect(hint).toBeVisible();
			await expect(page.getByRole('dialog')).toHaveCount(0);
			if (device === 'a phone') {
				// The panel is far down there, so the top of the page says it too.
				await jumps.getByRole('button', { name: 'Renown full' }).click();
				await expect(panel.getByRole('heading', { name: 'Ascension' })).toBeFocused();
				await expect(page).toHaveURL(/#team\/cups$/);
			}
			await expect(hint).toBeInViewport({ ratio: 1 });
			const overflow = await page.evaluate(() => {
				const { scrollWidth, clientWidth } = document.documentElement;
				return scrollWidth - clientWidth;
			});
			expect(overflow).toBeLessThanOrEqual(0);

			await panel.getByRole('button', { name: 'See what you lose and keep' }).click();
			await page.getByRole('button', { name: /^Ascend for/ }).click();
			await expect(page.getByRole('status').filter({ hasText: 'A new run begins' })).toBeVisible();
			await expect(hint).toBeEmpty();
			await expect(jumps.getByText('Renown full')).toHaveCount(0);
		});
	});
}

test('jumps to each part of the page on a phone without leaving it', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.addInitScript((save) => {
		localStorage.setItem('cscremental/save', save);
		sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, almostFull());
	await page.goto('/#team/cups');
	const jumps = page.getByRole('navigation', { name: 'On this page' });
	for (const [name, heading] of [
		['Goal', /^Win the/],
		['Cups', /^Circuit 46$/],
		['Training', /^Training$/],
		['Ascend', /^Ascension$/],
	] as const) {
		await jumps.getByRole('button', { name }).click();
		const target = page.getByRole('heading', { level: 2, name: heading });
		await expect(target).toBeFocused();
		await expect(target).toBeInViewport({ ratio: 1 });
		await expect(page).toHaveURL(/#team\/cups$/);
	}
});
