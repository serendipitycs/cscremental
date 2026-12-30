import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** Opens the range and notes every sound that starts, with how long it waits and how long it lasts. */
async function openRange(page: Page, volume: number) {
	await page.addInitScript((setting) => {
		localStorage.setItem('cscremental/settings', JSON.stringify({ volume: setting }));
		const started: { wait: number; length: number }[] = [];
		Object.assign(window, { started });
		const { start } = AudioBufferSourceNode.prototype;
		AudioBufferSourceNode.prototype.start = function (at = 0) {
			const wait = Math.max(0, at - this.context.currentTime);
			started.push({ wait, length: this.buffer!.duration });
			start.call(this, at);
		};
	}, volume);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Aim range' })).toBeVisible();
	await page.clock.runFor(200);
}

const started = (page: Page) =>
	page.evaluate(
		() => (window as unknown as { started: { wait: number; length: number }[] }).started,
	);

test('plays a shot and its hit without waiting, then a reload', async ({ page }) => {
	await openRange(page, 1);
	const body = (await page.locator('[data-target] .target-body').first().boundingBox())!;
	await page.mouse.click(body.x + body.width / 2, body.y + body.height / 2);
	const shot = await started(page);
	expect(shot).toHaveLength(2);
	expect(shot.map(({ wait }) => wait)).toEqual([0, 0]);
	expect(shot[0]!.length).toBeGreaterThan(shot[1]!.length);

	await page.keyboard.press('r');
	expect(await started(page)).toHaveLength(3);
	await page.clock.runFor(2000);
	await expect(page.getByTestId('ammo')).toHaveText('10 / 10');
	expect(await started(page)).toHaveLength(5);
});

test('plays nothing at volume 0', async ({ page }) => {
	await openRange(page, 0);
	const corner = (await page.getByTestId('range-stage').boundingBox())!;
	await page.mouse.click(corner.x + 2, corner.y + 2);
	await expect(page.getByTestId('ammo')).toHaveText('9 / 10');
	await page.keyboard.press('r');
	await page.clock.runFor(2000);
	expect(await started(page)).toEqual([]);
});
