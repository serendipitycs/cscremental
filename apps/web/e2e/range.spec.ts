import { formatNum } from '@cscremental/format';
import { serializeGame } from '@cscremental/save';
import { num } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

const amount = (value: number) => formatNum(num(value));

// Real time moves CSS animations, even though the page's clock stands still.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** Opens the range and waits for the first target. */
async function openRange(page: Page) {
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Aim range' })).toBeVisible();
	await page.clock.runFor(200);
}

/** Of a target that still stands. One that just fell stays visible for a moment. */
async function centerOf(page: Page, part: 'head' | 'body') {
	const box = (await page.locator(`[data-target] .target-${part}`).first().boundingBox())!;
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function boxesOverlap(
	a: { x: number; y: number; width: number; height: number },
	b: { x: number; y: number; width: number; height: number },
) {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test('keeps the start hint off the targets', async ({ page }) => {
	await openRange(page);
	const hint = page.getByText('Click the targets. Heads pay double.');
	await expect(hint).toBeVisible();
	await expect(page.getByTestId('range-stage')).not.toContainText('Click the targets');
	const hintBox = (await hint.boundingBox())!;
	for (const target of await page.locator('[data-target]').all()) {
		const box = await target.boundingBox();
		if (box) expect(boxesOverlap(hintBox, box)).toBe(false);
	}
});

test('pays for hits by mouse, and reloads an empty magazine', async ({ page }) => {
	await openRange(page);
	const money = page.getByTestId('money');
	const ammo = page.getByTestId('ammo');
	const stage = page.getByTestId('range-stage');

	const head = await centerOf(page, 'head');
	await page.mouse.click(head.x, head.y);
	await expect(money).toHaveText(amount(2));
	await expect(stage).toContainText(`+${amount(2)}`);
	await expect(ammo).toHaveText('9 / 10');

	// The feedback goes away without motion too.
	await page.clock.runFor(1000);
	await expect(stage).not.toContainText('+');

	const corner = (await stage.boundingBox())!;
	for (let shot = 0; shot < 9; shot++) await page.mouse.click(corner.x + 2, corner.y + 2);
	await expect(stage).toContainText('Miss');
	await expect(ammo).toHaveText('0 / 10');
	await page.mouse.click(corner.x + 2, corner.y + 2);
	await expect(stage).toContainText('Reloading');
	await page.clock.runFor(2000);
	await expect(ammo).toHaveText('10 / 10');
	await expect(money).toHaveText(amount(2));
});

async function openFullTeamRange(page: Page) {
	const { fullTeam } = samples;
	const save = serializeGame(
		{
			...fullTeam,
			run: { ...fullTeam.run, player: { seat: 'leader', isIn: true } },
		},
		Date.parse('2027-01-01T12:00:00Z'),
	);
	await page.addInitScript((text) => {
		localStorage.setItem('cscremental/save', text);
	}, save);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByRole('heading', { name: 'Aim range' })).toBeVisible();
	await page.clock.runFor(200);
}

async function shootUntilFocusCoversHits(page: Page, tap: boolean) {
	await page.getByRole('radio', { name: 'Five lanes' }).check();
	await page.clock.runFor(200);
	const upgrade = page.getByRole('listitem').filter({ hasText: 'Steady Grip' });
	const lit = page.getByRole('button', { name: 'target up' });
	for (let shot = 0; shot < 80; shot++) {
		if ((await upgrade.innerText()).includes('Hits fill Focus instead')) return;
		if ((await lit.count()) === 0) {
			await page.clock.runFor(200);
			continue;
		}
		const lane = /Lane (\d)/.exec((await lit.first().getAttribute('aria-label'))!)![1]!;
		if (tap) await lit.first().tap();
		else await page.keyboard.press(lane);
		await page.clock.runFor(400);
	}
	await expect(upgrade).toContainText('Hits fill Focus instead, so this doesn’t raise income.');
}

test('shows an upgrade description from its icon', async ({ page }) => {
	await openRange(page);
	await expect(page.getByText('Every hit pays more.')).toBeHidden();
	await page.getByRole('button', { name: 'About Steady Grip' }).hover();
	await expect(page.getByRole('tooltip').filter({ hasText: 'Every hit pays more.' })).toBeVisible();
});

test('buys an upgrade with money from the range', async ({ page }) => {
	await openRange(page);
	const upgrade = page.getByRole('listitem').filter({ hasText: 'Steady Grip' });
	const buy = upgrade.getByRole('button', { name: /^Buy / });
	await expect(buy).toBeDisabled();
	for (let hit = 0; hit < 5; hit++) {
		const head = await centerOf(page, 'head');
		await page.mouse.click(head.x, head.y);
		await page.clock.runFor(500);
	}
	await buy.click();
	await expect(upgrade).toContainText('level 1');
});

test('stops promising more pay per hit once Focus covers hits', async ({ page }) => {
	test.setTimeout(60_000);
	await openFullTeamRange(page);
	const upgrade = page.getByRole('listitem').filter({ hasText: 'Steady Grip' });
	await expect(upgrade).toContainText('→');
	await shootUntilFocusCoversHits(page, false);
	await expect(upgrade).toContainText('Hits fill Focus instead, so this doesn’t raise income.');
	await expect(upgrade).not.toContainText('→');
});

for (const width of [320, 1280]) {
	test(`names Focus in the income only while it adds some, at ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await openFullTeamRange(page);
		const bar = page.locator('.cash-bar');
		const label = bar.locator('.income .label');
		/** Where everything in the bar starts, and how far the page scrolls sideways. */
		const layout = () =>
			bar.evaluate((node) => ({
				parts: [node, ...node.children].map((part) => {
					const { x, y, height } = part.getBoundingClientRect();
					return [x, y, height];
				}),
				overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			}));
		await expect(label).toHaveText('Team per second');
		const before = await layout();
		expect(before.overflow).toBe(0);

		await page.getByRole('radio', { name: 'Five lanes' }).check();
		const lit = page.getByRole('button', { name: 'target up' });
		for (let wait = 0; wait < 50 && (await lit.count()) === 0; wait++) {
			await page.clock.runFor(200);
		}
		const lane = /Lane (\d)/.exec((await lit.first().getAttribute('aria-label'))!)![1]!;
		await page.keyboard.press(lane);
		await page.clock.runFor(200);
		await expect(label).toHaveText('Team + Focus / s');
		await expect(bar.locator('.income-focus')).toBeVisible();
		expect(await layout()).toEqual(before);

		await page.clock.runFor(30_000);
		await expect(label).toHaveText('Team per second');
	});
}

test('keeps five lanes on keys 1 to 5 after a reload', async ({ page }) => {
	await openRange(page);
	await page.getByRole('radio', { name: 'Five lanes' }).check();
	await page.reload();
	await page.clock.runFor(200);
	const lit = page.getByRole('button', { name: 'target up' });
	const lane = /Lane (\d)/.exec((await lit.first().getAttribute('aria-label'))!)![1]!;
	await page.keyboard.press(lane);
	await expect(page.getByTestId('money')).toHaveText(amount(1));
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('pays for a tap and keeps the page where it is', async ({ page }) => {
		await openRange(page);
		const body = await centerOf(page, 'body');
		await page.touchscreen.tap(body.x, body.y);
		await expect(page.getByTestId('money')).toHaveText(amount(1));
		const width = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(width).toBeLessThanOrEqual(390);
	});

	test('keeps the start hint off the targets', async ({ page }) => {
		await openRange(page);
		const hint = page.getByText('Tap the targets. Heads pay double.');
		await expect(hint).toBeVisible();
		await expect(page.getByTestId('range-stage')).not.toContainText('Tap the targets');
		const hintBox = (await hint.boundingBox())!;
		for (const target of await page.locator('[data-target]').all()) {
			const box = await target.boundingBox();
			if (box) expect(boxesOverlap(hintBox, box)).toBe(false);
		}
	});

	test('opens an upgrade description by tapping its icon', async ({ page }) => {
		await openRange(page);
		await page.getByRole('button', { name: 'About Steady Grip' }).tap();
		await expect(
			page.getByRole('tooltip').filter({ hasText: 'Every hit pays more.' }),
		).toBeVisible();
		const width = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(width).toBeLessThanOrEqual(390);
	});

	test('says Steady Grip does not raise income once Focus is full', async ({ page }) => {
		test.setTimeout(60_000);
		await openFullTeamRange(page);
		const upgrade = page.getByRole('listitem').filter({ hasText: 'Steady Grip' });
		await shootUntilFocusCoversHits(page, true);
		await expect(upgrade).toContainText('Hits fill Focus instead, so this doesn’t raise income.');
		await expect(upgrade).not.toContainText('→');
		const width = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(width).toBeLessThanOrEqual(390);
	});
});
