import { serializeGame } from '@cscremental/save';
import { createGameState, num } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

async function openUpgrades(
	page: Page,
	upgradeLevels: Record<string, number>,
	textSize = 'normal',
) {
	const fresh = createGameState('upgrades');
	const state = { ...fresh, run: { ...fresh.run, money: num(1e6), upgradeLevels } };
	await page.addInitScript(
		([save, settings]) => {
			localStorage.setItem('cscremental/save', save!);
			localStorage.setItem('cscremental/settings', settings!);
			sessionStorage.setItem('cscremental/title-seen', 'yes');
		},
		[serializeGame(state, Date.parse('2027-01-01T12:00:00Z')), JSON.stringify({ textSize })],
	);
	await page.goto('/#range');
	await expect(page.locator('.range-upgrade').first()).toBeVisible();
	await page.clock.runFor(200);
}

const row = (page: Page, name: string) =>
	page.locator('.range-upgrade').filter({ has: page.getByRole('heading', { name }) });

test('moves a bought-out upgrade down only after the player stops clicking', async ({ page }) => {
	await openUpgrades(page, { 'extra-targets': 3 });
	const buy = (await row(page, 'Targets').getByRole('button', { name: /^Buy / }).boundingBox())!;
	const headings = page.locator('.range-upgrade h3');
	for (let click = 0; click < 8; click++) {
		await page.mouse.click(buy.x + buy.width / 2, buy.y + buy.height / 2);
		await page.clock.runFor(300);
	}
	await expect(headings.nth(1)).toContainText('Targets Lv 4');
	await page.clock.runFor(1000);
	await expect(headings.last()).toContainText('Targets Lv 4');
	await expect(row(page, 'Auto-Reload')).toBeVisible();
	await expect(row(page, 'Auto-Reload').getByRole('button', { name: /^Buy / })).toBeEnabled();

	await row(page, 'Targets').getByRole('button', { name: 'About Targets' }).hover();
	await expect(row(page, 'Targets').getByRole('tooltip')).toBeVisible();
});

test('shows each description to a mouse that moves down the icons', async ({ page }) => {
	await openUpgrades(page, {});
	for (const item of await page.locator('.range-upgrade').all()) {
		// Fails when the tip of the row above covers this icon.
		await item.getByRole('button', { name: /^About / }).hover();
		await expect(item.getByRole('tooltip')).toBeVisible();
	}
});

test('keeps the keyboard on an upgrade that it bought out', async ({ page }) => {
	await openUpgrades(page, { 'extra-targets': 1 });
	const upgrade = row(page, 'Auto-Reload');
	await upgrade.getByRole('button', { name: /^Buy / }).focus();
	await page.keyboard.press('Enter');
	const about = upgrade.getByRole('button', { name: 'About Auto-Reload' });
	await expect(about).toBeFocused();
	await page.clock.runFor(1100);
	await expect(page.locator('.range-upgrade').last()).toContainText('Auto-Reload');
	await expect(about).toBeFocused();
	await expect(upgrade.getByRole('tooltip')).toBeVisible();
});

for (const width of [320, 390, 1280]) {
	for (const textSize of ['normal', 'large']) {
		test(`gives every upgrade the same shape at ${width} px, ${textSize} text`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 844 });
			// Locked, for sale, bought out and special all at once.
			await openUpgrades(page, { 'hit-pay': 40, 'extra-targets': 4, 'auto-reload': 1 }, textSize);
			const {
				heights,
				wide,
				page: overflow,
			} = await page.evaluate(() => {
				const rows = [...document.querySelectorAll('.range-upgrade')];
				const heightOf = (node: Element) => Math.round(node.getBoundingClientRect().height);
				return {
					heights: rows.flatMap((item) => [
						heightOf(item),
						heightOf(item.querySelector('.info-tip-button')!),
						heightOf(item.lastElementChild!),
					]),
					wide: rows
						.map((item) => item.querySelector('h3')!)
						.filter((name) => name.scrollWidth > name.clientWidth)
						.map((name) => name.textContent),
					page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				};
			});
			expect(new Set(heights).size, heights.join(', ')).toBe(1);
			expect(wide).toEqual([]);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}
}

test('starts a first run with only Grip', async ({ page }) => {
	await openUpgrades(page, {});
	await expect(page.locator('.range-upgrade')).toHaveCount(1);
	await expect(page.locator('.range-upgrade h3')).toContainText('Grip');
});

test('shows Targets after the first Grip purchase', async ({ page }) => {
	await openUpgrades(page, { 'hit-pay': 1 });
	await expect(row(page, 'Grip')).toBeVisible();
	await expect(row(page, 'Targets')).toBeVisible();
	await expect(page.locator('.range-upgrade')).toHaveCount(2);
});
