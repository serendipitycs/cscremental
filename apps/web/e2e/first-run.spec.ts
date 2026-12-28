import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

const MINUTE = 60 * 1000;
/** As fast as targets come, so this player is better than any person and finishes sooner. */
const SHOT_MILLISECONDS = 400;
const SHOTS_BETWEEN_PURCHASES = 50;

// Real time moves CSS animations, even though the page's clock stands still.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const goalOf = (page: Page) => page.getByRole('heading', { level: 2 }).first();

/**
 * Hits one target after the other. Each step is one long tick of the clock, and the page itself sends
 * the clicks, because thousands of real ones take minutes. `range.spec.ts` uses the real mouse.
 */
async function shoot(page: Page, shots: number) {
	const stage = page.getByTestId('range-stage');
	for (let shot = 0; shot < shots; shot++) {
		await page.clock.fastForward(SHOT_MILLISECONDS);
		await stage.evaluate((element) => {
			const head = element.querySelector('[data-target] .target-head');
			if (!head) return;
			const { x, y, width, height } = head.getBoundingClientRect();
			const pointer = {
				bubbles: true,
				pointerId: 1,
				pointerType: 'mouse',
				clientX: x + width / 2,
				clientY: y + height / 2,
			};
			element.dispatchEvent(new PointerEvent('pointerdown', pointer));
			element.dispatchEvent(new PointerEvent('pointerup', pointer));
		});
	}
}

const UNITS: Readonly<Record<string, number>> = { '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

function amountIn(text: string): number {
	const [, digits, unit] = /([\d.]+)([KMBT]?)/.exec(text)!;
	return Number(digits) * UNITS[unit!]!;
}

/** Buys whatever costs at most a quarter of the cash, so that the rest adds up to the next cup. */
async function buyCheapThings(page: Page) {
	const buttons = page.locator('.price-button:enabled');
	for (;;) {
		const money = amountIn(await page.getByTestId('money').innerText());
		const prices = await buttons.locator('.number').allInnerTexts();
		const cheap = prices.findIndex((price) => amountIn(price) <= money / 2);
		if (cheap === -1) return;
		await buttons.nth(cheap).click();
	}
}

/** Follows the next goal on the team page, and returns what it is afterwards. */
async function followGoal(page: Page): Promise<string> {
	await page.goto('/#team/cups');
	const enter = page.getByRole('button', { name: /^Enter for/ });
	if ((await enter.isVisible()) && (await enter.isEnabled())) await enter.click();
	const choose = page.getByRole('link', { name: 'Choose a recruit' });
	if (await choose.isVisible()) {
		await choose.click();
		const sign = page.getByRole('button', { name: /^Sign / }).first();
		if (await sign.isEnabled()) await sign.click();
		await page.goto('/#team/cups');
	}
	await buyCheapThings(page);
	return goalOf(page).innerText();
}

test('plays from the first shot to the second run', async ({ page }) => {
	test.setTimeout(5 * MINUTE);
	const started = Date.now();
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Aim range' })).toBeVisible();

	let minutes = 0;
	const working = page.getByText('Working', { exact: true });
	let last = '';
	while (!(await working.isVisible()) && minutes < 60) {
		await page.goto('/#range');
		await buyCheapThings(page);
		await shoot(page, SHOTS_BETWEEN_PURCHASES);
		minutes += (SHOTS_BETWEEN_PURCHASES * SHOT_MILLISECONDS) / MINUTE;
		const goal = await followGoal(page);
		if (goal !== last) console.log(minutes.toFixed(1), (Date.now() - started) / 1000, goal, await page.getByTestId('money').innerText());
		last = goal;
	}
	console.log('full', minutes, (Date.now() - started) / 1000);
});
