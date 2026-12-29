import { serializeGame } from '@cscremental/save';
import { createGameState, num } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

const CASE = 'warmup-case';

/** Starts after the first cup with cases to open. The seed always gives the same drops. */
async function openCases(page: Page, seed: string, ascensions = 0): Promise<void> {
	const state = createGameState(seed);
	const save = serializeGame(
		{
			...state,
			run: { ...state.run, cupsWon: 1, money: num('1e6') },
			permanent: { ...state.permanent, ascensions, unopenedCases: { [CASE]: 2 } },
		},
		0,
	);
	await page.addInitScript((text) => {
		window.localStorage.setItem('cscremental/save', text);
		window.sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, save);
	await page.goto('/#cases');
}

/** Seed `s9983` drops a gold item first, and `s1` a blue one. */
const item = (page: Page, name: string) => page.getByRole('heading', { name });

test('opens a case step by step and shows the wear last', async ({ page }) => {
	await openCases(page, 's9983');
	await page.getByRole('button', { name: 'Open case' }).click();
	const reveal = page.getByTestId('reveal');
	await expect(reveal).toHaveAttribute('data-phase', 'climb');
	await expect(item(page, 'Thirteen Nil')).toBeHidden();

	await page.clock.runFor(4500);
	await expect(reveal).toHaveAttribute('data-phase', 'item');
	await expect(item(page, 'Thirteen Nil')).toBeVisible();
	await expect(page.getByText('0.0335')).toBeHidden();

	await page.clock.runFor(4000);
	await expect(page.getByText('0.0335')).toBeVisible();
	await page.getByRole('button', { name: 'Done' }).click();
	await expect(reveal).toBeHidden();
});

test('skips to the result, and a second key press opens nothing', async ({ page }) => {
	await openCases(page, 's1');
	await page.getByRole('button', { name: 'Open case' }).click();
	await page.keyboard.press('Enter');
	await expect(item(page, 'Pocket Change')).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Open next (1 left)' })).toBeVisible();
	await expect(item(page, 'Pocket Change')).toBeVisible();
	await expect(page.getByText('This slot is locked')).toBeHidden();

	await page.getByRole('button', { name: 'Open next' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Open next' })).toBeHidden();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('reveal')).toBeHidden();
	await expect(page.getByRole('button', { name: 'Open case' })).toBeDisabled();
});

test('opens every waiting case at once and shows one summary', async ({ page }) => {
	await openCases(page, 's1');
	await page.getByRole('button', { name: 'Open all 2' }).click();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: '2 cases opened' })).toBeVisible();
	await page.getByRole('button', { name: 'Done' }).click();
	await expect(page.getByRole('button', { name: 'Open case' })).toBeDisabled();
});

test('shows the result at once with reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await openCases(page, 's9983');
	await page.getByRole('button', { name: 'Open case' }).click();
	await expect(item(page, 'Thirteen Nil')).toBeVisible();
	await expect(page.getByText('0.0335')).toBeVisible();
	// It's an emblem, and the tree hasn't opened that slot yet.
	await expect(page.getByText('This slot is locked')).toBeVisible();
});

test('says why a later run sells no cases before its team is signed', async ({ page }) => {
	await openCases(page, 's1', 1);
	await expect(page.getByText('once your whole team is signed')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Buy 1' })).toBeHidden();
	await expect(page.getByRole('button', { name: 'Open case' })).toBeEnabled();
});
