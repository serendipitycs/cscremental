import { expect, test as base } from '@playwright/test';

export { expect };

/**
 * The `page` of every browser test. Its clock stands still until the test moves it with
 * `page.clock.runFor`, so a slow machine can't change the result. Errors in the page fail the test.
 */
export const test = base.extend({
	page: async ({ page }, use) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(message.text());
		});
		await page.clock.install({ time: new Date('2027-01-01T12:00:00Z') });
		await page.clock.pauseAt(new Date('2027-01-01T12:00:01Z'));

		await use(page);

		expect(errors, 'errors in the page').toEqual([]);
	},
});
