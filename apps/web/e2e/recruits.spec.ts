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
			if (text === 'Sign all 5') {
				await page.getByRole('button', { name: 'Choose a recruit for Entry' }).click();
				await expect(
					page
						.locator('.recruit-offers')
						.getByRole('button', { name: /^Sign / })
						.first(),
				).toBeVisible();
			}
			expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);
		}
	});

	test(`does not wait for the Coach to sign on a ${device}`, async ({ page }) => {
		await page.setViewportSize(viewport);
		await openSave(page, '/#team/cups');
		await expect(page.getByRole('heading', { name: 'Sign your team' })).toBeVisible();
		await expect(page.getByRole('timer')).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'See the offers' })).toHaveCount(0);
		expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);

		await page.goto('/#team/recruits');
		await expect(page.getByRole('button', { name: 'Sign all 5' })).toBeVisible();
		const offerSigns = page.locator('.recruit-offers').getByRole('button', { name: /^Sign / });
		await expect(offerSigns).toHaveCount(0);
		await page.getByRole('button', { name: 'Choose a recruit for Entry' }).click();
		await expect(offerSigns.first()).toBeVisible();
		await page.getByRole('button', { name: 'Hide recruits for Entry' }).click();
		await expect(offerSigns).toHaveCount(0);
		await page.clock.runFor(11_000);
		await expect(page.getByRole('heading', { name: 'Sign your team' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Sign all 5' })).toBeVisible();
		await expect(page.getByText('Your place')).toHaveCount(0);
	});
}
