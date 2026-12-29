import { formatNum } from '@cscremental/format';
import { num } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

const MINUTE = 60 * 1000;
const ZERO = formatNum(num(0));
/** As fast as targets come, so this player is better than any person and finishes sooner. */
const SHOT_MILLISECONDS = 400;
const SHOTS_BETWEEN_PURCHASES = 50;
/** Three times what it takes. */
const MAX_ROUNDS = 450;

// Real time moves CSS animations, even though the page's clock stands still.
// A trace of thousands of steps doubles the time.
test.use({ contextOptions: { reducedMotion: 'reduce' }, trace: 'off' });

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
	// Offers for a new seat come one tick after the cup.
	await page.clock.runFor(100);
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
		const cheap = prices.findIndex((price) => amountIn(price) <= money / 4);
		if (cheap === -1) return;
		await buttons.nth(cheap).click();
	}
}

/** Enters the next cup or signs the next recruit once there is enough cash. */
async function followGoal(page: Page) {
	await page.goto('/#team/cups');
	const enter = page.getByRole('button', { name: /^Enter for/ });
	if ((await enter.isVisible()) && (await enter.isEnabled())) await enter.click();
	const choose = page.getByRole('link', { name: 'Choose a recruit' });
	if (await choose.isVisible()) {
		await choose.click();
		const plus = page.getByRole('button', { name: /^Choose a recruit for / }).first();
		await plus.waitFor({ state: 'visible' });
		await plus.click();
		const sign = page
			.locator('.recruit-offers')
			.getByRole('button', { name: /^Sign / })
			.first();
		await sign.waitFor({ state: 'visible' });
		if (await sign.isEnabled()) await sign.click();
		await page.goto('/#team/cups');
	}
	await buyCheapThings(page);
}

/** Shoots, buys and enters cups until the team is full. The Coach joins off. */
async function fillTeam(page: Page) {
	const coachOff = page.getByText('Off', { exact: true });
	for (let round = 0; round < MAX_ROUNDS; round++) {
		await page.goto('/#range');
		await buyCheapThings(page);
		await shoot(page, SHOTS_BETWEEN_PURCHASES);
		await followGoal(page);
		if (await coachOff.isVisible()) return;
	}
	throw new Error(`The team isn't full after ${MAX_ROUNDS} rounds`);
}

test('plays from the first shot to the second run', async ({ page }) => {
	test.setTimeout(5 * MINUTE);
	page.setDefaultTimeout(5000);
	const money = page.getByTestId('money');

	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Aim range' })).toBeVisible();

	await fillTeam(page);
	await page.goto('/#team/cups');
	await expect(page.getByText('Off', { exact: true })).toBeVisible();
	await page.getByLabel('Coach is on').check();
	await expect(page.getByText('On', { exact: true })).toBeVisible();
	await expect(page.getByText('He does nothing for now', { exact: false })).toBeVisible();
	await expect(page.getByText('4 of 6 won')).toBeVisible();

	// The free case of the Duo Cup still waits, because only the player opens cases.
	await page.goto('/#cases');
	await page.getByRole('button', { name: 'Open case' }).click();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Done' }).click();
	await expect(page.getByRole('link', { name: 'Loadout' })).toBeVisible();

	await page.goto('/#team/recruits');
	await page.getByRole('radio', { name: 'Out' }).check();
	await expect(page.getByRole('heading', { name: "You're out" })).toBeVisible();

	// Last two cups need the player to enter them. Longer jumps would count as time away.
	await page.goto('/#team/cups');
	const ascend = page.getByRole('button', { name: 'See what changes' });
	for (let jump = 0; jump < 30 && !(await ascend.isVisible()); jump++) {
		await followGoal(page);
		await buyCheapThings(page);
		if (await ascend.isVisible()) break;
		await page.clock.fastForward(4 * MINUTE);
	}
	await ascend.click();
	await page.getByRole('button', { name: 'Ascend for 10 Renown' }).click();
	await expect(goalOf(page)).toHaveText('Sign your team');
	await expect(money).toHaveText(ZERO);

	await page.getByRole('link', { name: 'Choose recruits' }).click();
	await page.getByRole('button', { name: 'Sign all 5' }).click();
	await page.reload();
	await page.goto('/#team/cups');
	await expect(page.getByText('10 Renown', { exact: true })).toBeVisible();
	await page.clock.runFor(10_000);
	await expect(money).not.toHaveText(ZERO);
});
