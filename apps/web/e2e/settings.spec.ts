import { serializeGame } from '@cscremental/save';
import { createGameState } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

async function openSettings(page: Page) {
	const save = serializeGame(createGameState('settings'), 0);
	await page.addInitScript((text) => {
		window.localStorage.setItem('cscremental/save', text);
		window.sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, save);
	await page.goto('/#settings');
}

test('selects the exported save and offers a copy button', async ({ page }) => {
	await openSettings(page);
	await page.getByRole('button', { name: 'Export' }).click();
	const area = page.getByLabel('Save text');
	await expect(area).not.toHaveValue('');
	await expect(page.getByRole('button', { name: 'Copy' })).toBeEnabled();
	expect(
		await area.evaluate(
			(field: HTMLTextAreaElement) =>
				field.selectionStart === 0 && field.selectionEnd === field.value.length,
		),
	).toBe(true);
});

test('gives the phone logo a tap target of at least 44 pixels', async ({ page }) => {
	await page.setViewportSize({ width: 412, height: 839 });
	await openSettings(page);
	const logo = page.getByRole('link', { name: 'CSCREMENTAL, start page' });
	const box = (await logo.boundingBox())!;
	expect(box.width).toBeGreaterThanOrEqual(44);
	expect(box.height).toBeGreaterThanOrEqual(44);
});
