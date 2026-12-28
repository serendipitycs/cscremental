import { loadContent } from '@cscremental/content/node';
import { serializeGame } from '@cscremental/save';
import { createGameState, num } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

test.skip(loadContent().tree.size === 0, 'The tree has no nodes yet');

/** A player who ascended once, and can pay for any first node whatever the content says. */
function savedGame(): string {
	const fresh = createGameState('tree');
	const permanent = { ...fresh.permanent, ascensions: 1, bestCircuit: 1, renown: num('1e50') };
	return serializeGame({ ...fresh, permanent }, Date.parse('2027-01-01T11:59:00Z'));
}

async function openTree(page: Page) {
	await page.addInitScript((save) => {
		if (localStorage.getItem('cscremental/save') === null) {
			localStorage.setItem('cscremental/save', save);
		}
	}, savedGame());
	await page.goto('/#tree');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Ascension tree' })).toBeVisible();
}

const cards = (page: Page) => page.locator('button[data-node]:visible');
const selected = (page: Page) => page.locator('button[data-node][aria-pressed="true"]');
const buyButton = (page: Page) =>
	page.getByRole('region', { name: 'Selected node' }).getByRole('button', { name: /^Buy / });

test('buys a node with the keyboard and keeps it after a reload', async ({ page }) => {
	await openTree(page);
	const id = await selected(page).getAttribute('data-node');
	const card = page.locator(`[data-node="${id}"]`);
	await expect(card).toHaveAttribute('data-status', 'affordable');
	const label = await card.getAttribute('aria-label');

	await card.focus();
	await page.keyboard.press('Enter');
	await expect(buyButton(page)).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('status')).toContainText('bought');
	await expect(card).not.toHaveAttribute('aria-label', label!);

	await page.keyboard.press('Escape');
	await expect(card).toBeFocused();
	const bought = await card.getAttribute('aria-label');
	await page.reload();
	await expect(card).toHaveAttribute('aria-label', bought!);
});

test('moves through the tree with the arrow keys', async ({ page }) => {
	await openTree(page);
	await selected(page).focus();
	await page.keyboard.press('Home');
	await expect(cards(page).first()).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(cards(page).first()).not.toBeFocused();
	await expect(selected(page)).toBeFocused();
	await page.keyboard.press('ArrowUp');
	await expect(cards(page).first()).toBeFocused();
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

	test('shows one branch at a time and buys with a tap', async ({ page }) => {
		await openTree(page);
		const branches = page.getByRole('group', { name: 'Branches' }).getByRole('button');
		for (const branch of await branches.all()) {
			await branch.tap();
			await expect(branch).toHaveAttribute('aria-pressed', 'true');
			await expect(page.locator('.tree-branch:visible')).toHaveCount(1);
		}
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBe(0);

		await buyButton(page).tap();
		await expect(page.getByRole('status')).toContainText('bought');
	});
});
