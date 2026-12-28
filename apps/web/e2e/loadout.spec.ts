import type { Page } from '@playwright/test';
import { serializeGame } from '@cscremental/save';
import {
	createGameState,
	RARITIES,
	SLOTS,
	START_CALIBER,
	type GameState,
	type OwnedCopy,
	type Stars,
} from '@cscremental/sim';
import { expect, test } from './test.ts';

const COPIES = 3000;

/** Thousands of copies of the launch items, with the first of each slot in the entry's loadout. */
function largeCollection(): GameState {
	const fresh = createGameState('loadout');
	const inventory = Array.from({ length: COPIES }, (_, index): OwnedCopy => {
		const slot = SLOTS[index % 5]!;
		const rarity = RARITIES[Math.floor(index / 5) % 5]!;
		return {
			id: index + 1,
			itemId: `launch-${slot}-${rarity}`,
			stars: ((Math.floor(index / 25) % 5) + 1) as Stars,
			wear: ((index * 7919) % 1_000_000) / 1e6,
			origin: { kind: 'case', caseId: 'warmup-case' },
			locked: false,
		};
	});
	return {
		...fresh,
		run: {
			...fresh.run,
			recruits: {
				...fresh.run.recruits,
				entry: {
					aliasId: 'alias-001',
					favouriteSlot: 'primary',
					traitId: 'closer',
					caliber: START_CALIBER,
					trainingLevel: 1,
				},
			},
		},
		permanent: {
			...fresh.permanent,
			inventory,
			nextCopyId: COPIES + 1,
			loadouts: {
				...fresh.permanent.loadouts,
				entry: {
					...fresh.permanent.loadouts.entry,
					sidearm: { copyId: 1, pinned: true },
					primary: { copyId: 2, pinned: false },
				},
			},
		},
	};
}

async function openLoadout(page: Page): Promise<void> {
	const save = serializeGame(largeCollection(), Date.parse('2027-01-01T12:00:00Z'));
	await page.addInitScript((text) => {
		localStorage.setItem('cscremental/save', text);
	}, save);
	await page.goto('/#loadout');
	await page.getByRole('button', { name: 'Play' }).click();
}

test('shows a large collection as a short list and opens one stack in parts', async ({ page }) => {
	await openLoadout(page);
	const inventory = page.locator('section').filter({ hasText: 'Inventory' });
	const stacks = page.getByTestId('stacks').getByRole('listitem');
	await expect(inventory).toContainText('3,000 copies of 25 items');
	await expect(stacks).toHaveCount(125);

	await page.getByLabel('Slot').selectOption('Blade');
	await page.getByLabel('Rarity').selectOption('Gold');
	await expect(stacks).toHaveCount(5);

	await stacks.first().getByRole('button').click();
	const details = page.getByRole('complementary', { name: 'Details' });
	await expect(details).toContainText('24 copies');
	await expect(details).toContainText('5 stars is the most an item can have.');
});

test('opens a slot from the keyboard and returns to it', async ({ page }) => {
	await openLoadout(page);
	const slot = page.getByRole('region', { name: 'Entry' }).getByRole('button', { name: 'Sidearm' });
	await expect(slot).toContainText('pinned');
	await slot.press('Enter');
	const details = page.getByRole('complementary', { name: 'Details' });
	await expect(details).toBeFocused();
	await expect(details).toContainText('Swap in');
	await page.keyboard.press('Escape');
	await expect(details).toBeHidden();
	await expect(slot).toBeFocused();
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 360, height: 740 } });

	test('fits the width and opens a slot in a sheet', async ({ page }) => {
		await openLoadout(page);
		const slot = page
			.getByRole('region', { name: 'Entry' })
			.getByRole('button', { name: 'Primary' });
		await slot.click();
		const sheet = page.getByRole('dialog', { name: 'Details' });
		await expect(sheet).toContainText('Swap in');
		await sheet.getByRole('button', { name: 'Close' }).click();
		await expect(sheet).toBeHidden();
		await expect(slot).toBeFocused();

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBe(0);
	});
});
