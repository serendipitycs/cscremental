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
			spares: {
				...fresh.permanent.spares,
				blue: { count: 64, bestWear: 0.0312, laterWears: [0.2, 0.61] },
			},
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

/** One emblem in Entry's locked slot, so the first-run loadout labels can be checked. */
function lockedEmblem(): GameState {
	const fresh = createGameState('locked-emblem');
	const copy: OwnedCopy = {
		id: 1,
		itemId: 'launch-emblem-pink',
		stars: 1,
		wear: 0.2,
		origin: { kind: 'case', caseId: 'warmup-case' },
		locked: false,
	};
	return {
		...fresh,
		run: {
			...fresh.run,
			cupsWon: 1,
			recruits: {
				...fresh.run.recruits,
				entry: {
					aliasId: 'alias-003',
					favouriteSlot: 'sidearm',
					traitId: 'closer',
					caliber: START_CALIBER,
					trainingLevel: 1,
				},
			},
		},
		permanent: {
			...fresh.permanent,
			inventory: [copy],
			nextCopyId: 2,
			loadouts: {
				...fresh.permanent.loadouts,
				entry: {
					...fresh.permanent.loadouts.entry,
					emblem: { copyId: 1, pinned: false },
				},
			},
		},
	};
}

async function openSave(page: Page, state: GameState, hash: string): Promise<void> {
	const save = serializeGame(state, Date.parse('2027-01-01T12:00:00Z'));
	await page.addInitScript((text) => {
		localStorage.setItem('cscremental/save', text);
	}, save);
	await page.goto(`/${hash}`);
	await page.getByRole('button', { name: 'Play' }).click();
}

test('shows a large collection as a short list and opens one stack in parts', async ({ page }) => {
	await openLoadout(page);
	const inventory = page.locator('section').filter({ hasText: 'Inventory' });
	const stacks = page.getByTestId('stacks').getByRole('listitem');
	await expect(inventory).toContainText('3,000 copies of 25 items');
	await expect(stacks).toHaveCount(125);

	await page.getByLabel('Slot').selectOption('Knife');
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

test('swaps a copy between two seats and pins it', async ({ page }) => {
	await openLoadout(page);
	const primary = (seat: string) =>
		page.getByRole('region', { name: seat }).getByRole('button', { name: 'Primary' });
	await expect(primary('Support')).toContainText('Empty');
	await primary('Support').click();
	const details = page.getByRole('complementary', { name: 'Details' });
	await details.getByRole('button', { name: 'swap with Entry' }).click();
	await expect(details).toContainText('Equipped and pinned.');
	await expect(primary('Support')).toContainText('pinned');
	await expect(primary('Entry')).toContainText('Empty');

	await primary('Entry').click();
	await expect(details.getByRole('button', { name: 'pinned by Support' })).toBeDisabled();
});

test('chooses several items for spare copies in a row', async ({ page }) => {
	await openLoadout(page);
	await page.getByRole('button', { name: 'Choose 2 items' }).click();
	const details = page.getByRole('complementary', { name: 'Details' });
	const blade = details.getByRole('button', { name: 'Purple Knife' });
	await blade.click();
	await expect(details).toContainText('wear 0.0312');
	await expect(details).toContainText('their best wear, 0.2000');
	await blade.click();
	await expect(details.getByRole('button', { name: 'Combine 3' })).toBeVisible();
	const inventory = page.locator('section').filter({ hasText: 'Inventory' });
	await expect(inventory).toContainText('3,002 copies of 25 items');
	await details.getByRole('button', { name: 'Close' }).click();
	await expect(page.getByRole('progressbar', { name: 'blue' })).toHaveAttribute(
		'aria-valuetext',
		'4 / 30',
	);
});

test('reads one copy of one item, and a locked slot, without counting it', async ({ page }) => {
	await openSave(page, lockedEmblem(), '#loadout');
	const inventory = page.locator('section').filter({ hasText: 'Inventory' });
	await expect(inventory).toContainText('1 copy of 1 item');
	await expect(inventory).not.toContainText('1 copy of 1 items');
	const stack = page.getByTestId('stacks').getByRole('listitem');
	await expect(stack).toContainText('Slot locked');
	await expect(stack).not.toContainText('in use');
	await expect(page.getByText('Items multiply income by')).toBeVisible();
	await expect(page.locator('.loadout-summary .amount')).toHaveText('×1');

	await stack.getByRole('button').click();
	const details = page.getByRole('complementary', { name: 'Details' });
	await expect(details).toContainText(
		'This slot is locked, so the item doesn’t multiply income yet.',
	);
	await expect(details).toContainText('slot locked on Entry');
	await expect(details).not.toContainText('used by Entry');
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

	test('reads the locked slot and the one-item count', async ({ page }) => {
		await openSave(page, lockedEmblem(), '#loadout');
		const inventory = page.locator('section').filter({ hasText: 'Inventory' });
		await expect(inventory).toContainText('1 copy of 1 item');
		const stack = page.getByTestId('stacks').getByRole('listitem');
		await expect(stack).toContainText('Slot locked');
		await stack.getByRole('button').click();
		const sheet = page.getByRole('dialog', { name: 'Details' });
		await expect(sheet).toContainText('slot locked on Entry');
		await expect(sheet).toContainText('This slot is locked');
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBe(0);
	});
});
