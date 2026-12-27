import { formatNum } from '@cscremental/format';
import { num } from '@cscremental/sim';
import { expect, test } from './test.ts';

/** Uses the game's own formatter, so a new number notation doesn't break this test. */
const amount = (value: number) => formatNum(num(value));

test('earns, buys an upgrade and keeps the progress after a reload', async ({ page }) => {
	await page.goto('/#bench');
	await page.getByRole('button', { name: 'Play' }).click();
	const money = page.getByTestId('money');
	const upgrade = page.getByRole('listitem').filter({ hasText: 'Placeholder Passive Upgrade' });
	const buy = upgrade.getByRole('button');
	await expect(money).toHaveText(amount(0));
	await expect(buy).toBeDisabled();

	for (let count = 0; count < 15; count++) {
		await page.getByRole('button', { name: 'Manual action' }).click();
	}
	await expect(money).toHaveText(amount(15));

	await buy.click();
	await expect(upgrade).toContainText('level 1');
	await expect(money).toHaveText(amount(0));

	await page.clock.runFor(5000);
	await expect(money).toHaveText(amount(5));

	await page.reload();
	await expect(upgrade).toContainText('level 1');
	await expect(money).toHaveText(amount(5));
});
