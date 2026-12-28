import type { Page } from '@playwright/test';
import { SAMPLES_URL } from './samples.ts';
import { expect, test } from './test.ts';

test.use({ baseURL: SAMPLES_URL, timezoneId: 'UTC' });

async function openSample(page: Page, sample: string, place = 'tour'): Promise<void> {
	await page.addInitScript(() => sessionStorage.setItem('cscremental/title-seen', 'yes'));
	await page.goto(`/?sample=${sample}#${place}`);
}

const panel = (page: Page, name: string) => page.getByRole('region', { name });
const contracts = (page: Page) => panel(page, 'Daily contracts').getByRole('listitem');
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

test('stays hidden while the game has no season', async ({ page }) => {
	await openSample(page, 'lateGame');
	await expect(heading(page, 'Aim range')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Tree' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Tour' })).toHaveCount(0);
});

test('swaps one contract a day with the keyboard', async ({ page }) => {
	await openSample(page, 'tourStart');
	await expect(contracts(page)).toHaveCount(3);
	await page.getByRole('button', { name: 'Swap two-cups' }).focus();
	await page.keyboard.press('Enter');

	await expect(page.getByText('two-cups is swapped.')).toBeVisible();
	await expect(contracts(page)).toHaveCount(3);
	await expect(heading(page, 'two-cups')).toHaveCount(0);
	await expect(contracts(page).nth(1).getByRole('heading')).toBeFocused();
	await expect(page.getByRole('button', { name: /^Swap/ })).toHaveCount(0);
});

test('brings new contracts and a new swap at midnight', async ({ page }) => {
	await page.clock.pauseAt(new Date('2027-01-11T23:59:50Z'));
	await openSample(page, 'tourStart');
	await page.getByRole('button', { name: 'Swap two-cups' }).click();
	await expect(page.getByText('42 days left')).toBeVisible();

	await page.clock.runFor(15_000);
	await expect(page.getByText('41 days left')).toBeVisible();
	await expect(contracts(page)).toHaveCount(6);
	await expect(page.getByRole('button', { name: /^Swap/ })).toHaveCount(6);
});

test('chooses an item with the keyboard and tells what came', async ({ page }) => {
	await openSample(page, 'tourItemChoice');
	const choice = panel(page, 'Choose an item');
	await expect(choice.getByRole('radio', { name: 'harbor-gloves' })).toBeChecked();
	await choice.getByRole('radio').focus();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');

	await expect(choice).toHaveCount(0);
	await expect(
		page.getByRole('status').filter({ hasText: 'harbor-gloves is yours' }),
	).toBeVisible();
	await expect(heading(page, 'harbor')).toBeFocused();

	await page.getByRole('button', { name: 'Got it' }).click();
	await expect(page.getByText('is yours')).toHaveCount(0);
	await expect(heading(page, 'harbor')).toBeFocused();
});

test('forgets the news of a game that an import replaced', async ({ page }) => {
	await openSample(page, 'tourItemChoice', 'settings');
	await page.getByRole('button', { name: 'Export' }).click();
	const save = await page.getByLabel('Save text').inputValue();
	await page.getByRole('link', { name: 'Tour' }).click();
	await page.getByRole('button', { name: 'Take harbor-gloves' }).click();
	await expect(page.getByText('harbor-gloves is yours')).toBeVisible();

	await page.getByRole('link', { name: 'Settings' }).first().click();
	await page.getByLabel('Save text').fill(save);
	page.once('dialog', (dialog) => void dialog.accept());
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByText('Save imported.')).toBeVisible();
	await page.getByRole('link', { name: 'Tour' }).click();
	await expect(panel(page, 'Choose an item')).toBeVisible();
	await expect(page.getByText('is yours')).toHaveCount(0);
});

test('tells which contract finished on another screen', async ({ page }) => {
	await openSample(page, 'tourItemChoice', 'team/cups');
	const training = panel(page, 'Training');
	await training.getByRole('radio', { name: 'Max' }).check();
	await training.getByRole('button').first().click();
	await page.getByRole('link', { name: 'Tour' }).click();
	await expect(page.getByText('level-30 finished: +1 Mark')).toBeVisible();
	await expect(heading(page, 'level-30')).toHaveCount(0);
});

test('shows the final result and the next date between seasons', async ({ page }) => {
	await openSample(page, 'tourOffSeason');
	await expect(panel(page, 'Off-season')).toContainText('Starts on March 1, in 5 days');
	await expect(panel(page, 'Weekly contract')).toContainText('13 / 20');
	const result = panel(page, 'harbor');
	await expect(result).toContainText('21 of 30');
	await expect(result.getByRole('heading', { name: 'harbor-gloves' })).toBeVisible();
	await expect(panel(page, 'Reward track')).toHaveCount(0);
});

test('enters the Tour cup with the keyboard', async ({ page }) => {
	await openSample(page, 'tourStart');
	const cup = panel(page, 'Tour cup');
	await cup.getByRole('button', { name: /^Enter for/ }).focus();
	await page.keyboard.press('Enter');
	await expect(cup.getByRole('progressbar', { name: 'Playing' })).toBeVisible();
	await expect(cup.getByRole('button')).toHaveCount(0);
	await expect(cup.getByRole('heading')).toBeFocused();
});

test('finishes a Tour cup that outlives its season', async ({ page }) => {
	await openSample(page, 'tourCupAfterSeason');
	await expect(panel(page, 'Tour cup')).toContainText('The harbor Tour is over');
	await page.clock.runFor(12_000);
	await expect(page.getByText('harbor Tour cup won')).toBeVisible();
	await expect(page.getByText('harbor-cups finished: +1 Mark')).toBeVisible();
	await expect(panel(page, 'Tour cup')).toHaveCount(0);
});

test('warns before ascending ends a Tour cup', async ({ page }) => {
	await openSample(page, 'tourCupRunning', 'team/cups');
	await page.getByRole('button', { name: 'See what you lose and keep' }).click();
	const dialog = page.getByRole('dialog', { name: 'Ascend and start a new run?' });
	await expect(dialog).toContainText('Your Tour cup is still running');
	await dialog.getByRole('button', { name: 'Not yet' }).click();
	await page.getByRole('link', { name: 'Tour' }).click();
	await expect(panel(page, 'Tour cup').getByRole('progressbar')).toBeVisible();
});

test('gives no Tour cup warning when none runs', async ({ page }) => {
	await openSample(page, 'tourStart', 'team/cups');
	await page.getByRole('button', { name: 'See what you lose and keep' }).click();
	const dialog = page.getByRole('dialog', { name: 'Ascend and start a new run?' });
	await expect(dialog).toBeVisible();
	await expect(dialog).not.toContainText('Tour cup');
});

test('mixes looks with the keyboard and goes back to the default', async ({ page }) => {
	await openSample(page, 'tourFinished');
	const kind = (name: string) => panel(page, 'Looks').getByRole('group', { name });
	const badge = kind('Badge frame');
	await expect(badge.getByRole('radio', { name: 'harbor-signature-badgeframe' })).toBeChecked();
	await kind('Target look').getByRole('radio', { name: 'Default' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(kind('Target look').getByRole('radio').nth(1)).toBeChecked();
	await expect(badge.getByRole('radio', { name: 'harbor-signature-badgeframe' })).toBeChecked();

	await badge.getByRole('radio', { name: 'Default' }).check({ force: true });
	await page.getByRole('link', { name: 'Tree' }).click();
	await page.getByRole('link', { name: 'Tour' }).click();
	await expect(badge.getByRole('radio', { name: 'Default' })).toBeChecked();
	await expect(kind('Target look').getByRole('radio').nth(1)).toBeChecked();
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

	for (const sample of [
		'tourStart',
		'tourItemChoice',
		'tourFinished',
		'tourOffSeason',
		'tourCupRunning',
		'tourCupAfterSeason',
	]) {
		test(`fits the width in ${sample}`, async ({ page }) => {
			await openSample(page, sample);
			await expect(heading(page, 'Daily contracts')).toBeVisible();
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			);
			expect(overflow).toBe(0);
		});
	}

	test('swaps with a tap', async ({ page }) => {
		await openSample(page, 'tourStart');
		await page.getByRole('button', { name: 'Swap headshots' }).tap();
		await expect(page.getByText('headshots is swapped.')).toBeVisible();
	});
});
