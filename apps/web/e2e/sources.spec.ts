import { serializeGame } from '@cscremental/save';
import { createGameState, num } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

/** After the Championship of a first run, the first circuit source is for sale. */
function afterChampionship(): string {
	const fresh = createGameState('sources');
	const { lateGame } = samples;
	const recruits = Object.fromEntries(
		Object.entries(lateGame.run.recruits).map(([seat, recruit]) => [
			seat,
			{ ...recruit!, caliber: 1360, trainingLevel: 40 },
		]),
	) as typeof fresh.run.recruits;
	return serializeGame(
		{
			run: {
				...fresh.run,
				tick: 50_000,
				money: num('1e12'),
				circuit: 2,
				circuitStartTick: 49_000,
				cupsWon: 6,
				recruits,
				player: { seat: 'leader', isIn: false },
			},
			permanent: {
				...fresh.permanent,
				coachUnlocked: true,
				coachEnabled: true,
				subOutUnlocked: true,
				bestCircuit: 1,
			},
			session: fresh.session,
		},
		Date.parse('2027-01-01T12:00:00Z'),
	);
}

async function openCups(page: Page) {
	await page.addInitScript((save) => {
		localStorage.setItem('cscremental/save', save);
		sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, afterChampionship());
	await page.goto('/#team/cups');
}

test('buys a circuit source from Training & cups', async ({ page }) => {
	await openCups(page);
	await expect(page.getByRole('heading', { name: 'Circuit sources' })).toBeVisible();
	const buy = page.getByRole('button', { name: /Buy Circuit 1 source/ });
	await expect(buy).toBeEnabled();
	await buy.click();
	await expect(page.getByText('Level 1')).toBeVisible();
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 360, height: 740 } });

	test('fits the source buttons without scrolling sideways', async ({ page }) => {
		await openCups(page);
		await expect(page.getByRole('heading', { name: 'Circuit sources' })).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBeLessThanOrEqual(0);

		const amounts = page.getByRole('region', { name: 'Circuit sources' }).locator('.choice span');
		await expect(amounts).toHaveCount(3);
		for (const amount of await amounts.all()) {
			const { width, height } = (await amount.boundingBox())!;
			expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
		}
	});
});
