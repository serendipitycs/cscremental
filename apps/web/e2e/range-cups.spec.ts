import { loadContent } from '@cscremental/content/node';
import { formatWait } from '@cscremental/format';
import { serializeGame } from '@cscremental/save';
import { createGameState, nextCup, num, TICKS_PER_SECOND, type GameState } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

const content = loadContent();

test.use({ contextOptions: { reducedMotion: 'reduce' } });

async function openWith(page: Page, state: GameState, hash = '/#range') {
	await page.addInitScript(
		(save) => {
			window.localStorage.setItem('cscremental/save', save);
			window.sessionStorage.setItem('cscremental/title-seen', 'yes');
		},
		serializeGame(state, 0),
	);
	await page.goto(hash);
}

test('shows the time left of a running cup on the range', async ({ page }) => {
	await openWith(page, samples.twoRecruits);
	const running = nextCup(samples.twoRecruits, content)!;
	const left = formatWait(
		(running.ticks - samples.twoRecruits.run.activeCup!.elapsedTicks) / TICKS_PER_SECOND,
	);
	const cup = page.getByRole('region', { name: 'Cup' });
	await expect(cup).toContainText('Trio Cup');
	await expect(cup).toContainText(`${left} left`);
});

test('says when a cup on the range is won', async ({ page }) => {
	const ticks = nextCup(samples.twoRecruits, content)!.ticks;
	const nearWin: GameState = {
		...samples.twoRecruits,
		run: { ...samples.twoRecruits.run, activeCup: { elapsedTicks: ticks - 10 } },
		session: {
			...samples.twoRecruits.session,
			range: { ...samples.twoRecruits.session.range, ticksSinceShot: 100 },
		},
	};
	await openWith(page, nearWin);
	await expect(page.getByRole('region', { name: 'Cup' })).toContainText('1s left');
	const stage = page.getByTestId('range-stage');
	await page.clock.runFor(200);
	const head = page.locator('[data-target] .target-head').first();
	await expect(head).toBeVisible();
	const box = (await head.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.clock.runFor(1500);
	await expect(page.getByRole('status')).toContainText('Trio Cup won');
	await expect(stage).toBeVisible();
});

test('says that Hold to Fire opens the first seat, then points to the team', async ({ page }) => {
	const ready: GameState = {
		...createGameState('hold'),
		run: {
			...createGameState('hold').run,
			money: num(2000),
			upgradeLevels: { 'auto-reload': 1, 'hit-pay': 1 },
		},
	};
	await openWith(page, ready);
	const upgrade = page.getByRole('listitem').filter({ hasText: 'Hold to Fire' });
	await expect(upgrade).toContainText('Opens the Entry seat, which starts the team.');
	await upgrade.getByRole('button').click();
	await expect(upgrade).toContainText('The Entry seat is open.');
	await upgrade.getByRole('link', { name: 'Sign a recruit on Team' }).click();
	await expect(page.getByRole('heading', { name: 'Team', level: 1 })).toBeVisible();
});

test('keeps the running cup text about shooting after the player stops', async ({ page }) => {
	await openWith(page, samples.twoRecruits, '/#team/cups');
	const goal = page.locator('.cups-goal');
	await expect(goal).toContainText('This cup only moves on while you shoot');
	await page.clock.runFor(4000);
	await expect(goal).toContainText('This cup only moves on while you shoot');
	await expect(goal).not.toContainText('just let it run');
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('shows the running cup without scrolling sideways', async ({ page }) => {
		await openWith(page, samples.twoRecruits);
		await expect(page.getByRole('region', { name: 'Cup' })).toContainText('Trio Cup');
		const width = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(width).toBeLessThanOrEqual(390);
	});

	test('says that Hold to Fire opens the first seat', async ({ page }) => {
		const ready: GameState = {
			...createGameState('hold'),
			run: {
				...createGameState('hold').run,
				money: num(2000),
				upgradeLevels: { 'auto-reload': 1, 'hit-pay': 1 },
			},
		};
		await openWith(page, ready);
		const upgrade = page.getByRole('listitem').filter({ hasText: 'Hold to Fire' });
		await expect(upgrade).toContainText('Opens the Entry seat, which starts the team.');
		await upgrade.getByRole('button').click();
		await expect(upgrade.getByRole('link', { name: 'Sign a recruit on Team' })).toBeVisible();
	});
});
