import { serializeGame } from '@cscremental/save';
import { samples } from '@cscremental/sim/samples';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

const devices = {
	phone: { width: 360, height: 740 },
	desktop: { width: 1280, height: 800 },
} as const;

/** Set before the app opens, because it saves its own state when it closes. */
async function openSave(page: Page, hash: string) {
	await page.goto('/icon.svg');
	await page.evaluate(
		(save) => {
			localStorage.setItem('cscremental/save', save);
			sessionStorage.setItem('cscremental/title-seen', 'yes');
		},
		serializeGame(samples.newTeam, 0),
	);
	await page.goto(hash);
}

const overflow = () => document.documentElement.scrollWidth - window.innerWidth;

for (const [device, viewport] of Object.entries(devices)) {
	test(`shows offers and a full team without scrolling sideways on a ${device}`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		for (const [state, text] of [
			[samples.newTeam, 'Sign all 5'],
			[samples.fullTeam, 'Your place'],
		] as const) {
			await page.goto('/icon.svg');
			await page.evaluate(
				(save) => {
					localStorage.setItem('cscremental/save', save);
					sessionStorage.setItem('cscremental/title-seen', 'yes');
				},
				serializeGame(state, 0),
			);
			await page.goto('/#team/recruits');
			await expect(page.getByText(text)).toBeVisible();
			expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);
		}
	});

	test(`shows the Coach countdown off Recruits on a ${device}`, async ({ page }) => {
		await page.setViewportSize(viewport);
		await openSave(page, '/#team/cups');
		await expect(page.getByRole('heading', { name: 'Sign your team' })).toBeVisible();
		await expect(page.getByRole('timer')).toHaveText('10s');
		await expect(page.getByRole('link', { name: 'See the offers' })).toBeVisible();
		expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);

		await page.goto('/#range');
		await expect(page.getByRole('timer')).toBeVisible();
		await page.getByRole('link', { name: 'See the offers' }).click();
		await expect(page.getByRole('button', { name: 'Sign all 5' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'See the offers' })).toHaveCount(0);
	});

	test(`restarts the Coach wait when the player scrolls on a ${device}`, async ({ page }) => {
		await page.setViewportSize(viewport);
		await openSave(page, '/#team/recruits');
		const timer = page.getByRole('timer');
		await expect(timer).toHaveText('10s');

		await page.clock.runFor(4000);
		await expect(timer).toHaveText('6s');

		await page.mouse.wheel(0, 600);
		await expect(timer).toHaveText('10s');

		await page.clock.runFor(4000);
		await expect(page.getByRole('button', { name: 'Sign all 5' })).toBeVisible();
		await expect(timer).toHaveText('6s');

		await page.clock.runFor(6100);
		await expect(page.getByText('Your place')).toBeVisible();
	});

	test(`lets the Coach sign after ten quiet seconds on a ${device}`, async ({ page }) => {
		await page.setViewportSize(viewport);
		await openSave(page, '/#team/cups');
		await expect(page.getByRole('heading', { name: 'Sign your team' })).toBeVisible();
		await page.clock.runFor(10_100);
		await expect(page.getByRole('heading', { name: 'Sign your team' })).toBeHidden();
		await expect(page.getByRole('timer')).toHaveCount(0);
		await page.goto('/#team/recruits');
		await expect(page.getByText('Your place')).toBeVisible();
	});
}
