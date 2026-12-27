import { serializeGame } from '@cscremental/save';
import { samples } from '@cscremental/sim/samples';
import { expect, test } from './test.ts';

for (const [device, viewport] of Object.entries({
	phone: { width: 360, height: 740 },
	desktop: { width: 1280, height: 800 },
})) {
	test(`shows offers and a full team without scrolling sideways on a ${device}`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		for (const [state, text] of [
			[samples.newTeam, 'Sign all 5'],
			[samples.fullTeam, 'Your place'],
		] as const) {
			// Set before the app opens, because it saves its own state when it closes.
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
			const overflow = () => document.documentElement.scrollWidth - window.innerWidth;
			expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);
		}
	});
}
