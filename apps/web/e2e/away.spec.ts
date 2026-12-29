import type { BrowserContext, Page } from '@playwright/test';
import { deserializeGame, serializeGame } from '@cscremental/save';
import { samples } from '@cscremental/sim/samples';
import { expect, test } from './test.ts';

const SAVE_KEY = 'cscremental/save';
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** Where `test.ts` stops the clock. */
const NOW = new Date('2027-01-01T12:00:01Z').getTime();

/** Puts a full team in the browser, saved at the given time, before the game first opens. */
const saveTeam = (context: BrowserContext, savedAt: number) =>
	context.addInitScript(
		([key, text]) => {
			if (localStorage.getItem(key) === null) localStorage.setItem(key, text);
		},
		[SAVE_KEY, serializeGame(samples.fullTeam, savedAt)] as const,
	);

const summary = (page: Page) => page.getByRole('dialog', { name: 'Welcome back' });

async function savedMoney(page: Page): Promise<number> {
	const text = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
	return deserializeGame(text!).state.run.money.toNumber();
}

test('welcomes the player back once, also after the clock moved', async ({ page, context }) => {
	await saveTeam(context, NOW - 9 * HOUR);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(summary(page)).toContainText('9h 00m');
	await expect(summary(page)).toContainText('stops earning after 2h 00m');
	const paid = await savedMoney(page);
	expect(paid).toBeGreaterThan(samples.fullTeam.run.money.toNumber());
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(summary(page)).toBeHidden();

	for (const time of [NOW - 9 * HOUR, NOW]) {
		await page.clock.setSystemTime(time);
		await page.reload();
		await expect(page.getByTestId('money')).toBeVisible();
		await expect(summary(page)).toBeHidden();
		expect(await savedMoney(page)).toBe(paid);
	}
});

test('does not spend the away pay while the welcome is open', async ({ page, context }) => {
	await saveTeam(context, NOW - 9 * HOUR);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(summary(page)).toBeVisible();
	await page.clock.runFor(5000);
	await expect(summary(page)).not.toContainText('New since you came back');
});

test('pays for sleep once, and closes the summary with Escape', async ({ page, context }) => {
	await saveTeam(context, NOW);
	await page.goto('/#settings');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
	await page.clock.fastForward(HOUR);
	await expect(summary(page)).toContainText('1h 00m');
	const paid = await savedMoney(page);

	// The range listens for keys like this, and must not shoot behind the summary.
	await page.evaluate(() => {
		window.addEventListener('keydown', ({ key }) => (document.title = `Heard ${key}`));
	});
	const title = await page.title();
	await page.keyboard.press('1');
	await summary(page).getByText('Time away').click();
	await page.keyboard.press('1');
	expect(await page.title()).toBe(title);

	await page.keyboard.press('Escape');
	await expect(summary(page)).toBeHidden();

	await page.reload();
	await expect(page.getByTestId('money')).toBeVisible();
	await expect(summary(page)).toBeHidden();
	expect(await savedMoney(page)).toBe(paid);
});

test('pays a handover between two tabs once', async ({ page, context }) => {
	await saveTeam(context, NOW - HOUR);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await page.getByRole('button', { name: 'Continue' }).click();
	const paid = await savedMoney(page);

	const second = await context.newPage();
	await second.goto('/');
	await second.getByRole('button', { name: 'Play here' }).click();
	await second.getByRole('button', { name: 'Play', exact: true }).click();
	await expect(second.getByTestId('money')).toBeVisible();
	await expect(summary(second)).toBeHidden();
	await expect(page.getByText('Already open in another tab')).toBeVisible();
	expect(await savedMoney(second)).toBe(paid);
});

test('plays here quickly after the other tab has closed', async ({ page, context }) => {
	await saveTeam(context, NOW);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	const second = await context.newPage();
	await second.goto('/');
	await expect(second.getByRole('button', { name: 'Play here' })).toBeVisible();
	await page.close();
	await second.getByRole('button', { name: 'Play here' }).click();
	await second.getByRole('button', { name: 'Play', exact: true }).click();
	await expect(second.getByTestId('money')).toBeVisible();
});
