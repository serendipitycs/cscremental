import { loadContent } from '@cscremental/content/node';
import { serializeGame } from '@cscremental/save';
import { createGameState, RANGE_WIDTH } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

// Real time moves CSS animations, even though the page's clock stands still.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const nodes = [...loadContent().tree.values()].filter(({ unlocks }) =>
	unlocks.some((unlock) => ['plateTargets', 'pairTargets', 'runnerTargets'].includes(unlock)),
);

/** Opens the range with every target type. The seed decides what appears, so it's always the same. */
async function openRange(page: Page, upgradeLevels: Record<string, number> = {}) {
	const fresh = createGameState('targets');
	const treeLevels = Object.fromEntries(nodes.map(({ id }) => [id, 1]));
	const permanent = { ...fresh.permanent, ascensions: 1, bestCircuit: 1, treeLevels };
	const run = { ...fresh.run, upgradeLevels: { 'extra-targets': 4, ...upgradeLevels } };
	const save = serializeGame({ ...fresh, run, permanent }, Date.parse('2027-01-01T11:59:59Z'));
	await page.addInitScript((text) => localStorage.setItem('cscremental/save', text), save);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(page.getByTestId('range-stage')).toBeVisible();
}

/** Lets time pass until something like this stands fully inside the range. */
async function waitForTarget(page: Page, selector: string) {
	const found = page.locator(`[data-target] ${selector}`).first();
	const stage = (await page.getByTestId('range-stage').boundingBox())!;
	for (let tick = 0; tick < 600; tick++) {
		await page.clock.runFor(100);
		if ((await found.count()) === 0) continue;
		const { x, width } = (await found.boundingBox())!;
		if (x > stage.x && x + width < stage.x + stage.width) return;
	}
	throw new Error(`No ${selector} appeared`);
}

/**
 * The place on the outline of a head or body that is farthest from its center. `outside` moves it
 * away from the center, in range units.
 */
async function farthestPointOf(page: Page, part: 'head' | 'body', outside: number) {
	const shape = page.locator(`[data-target] path.target-${part}`).first();
	const stage = (await page.getByTestId('range-stage').boundingBox())!;
	const pixels = (outside * stage.width) / RANGE_WIDTH;
	return shape.evaluate((element, away) => {
		const path = element as SVGPathElement;
		const length = path.getTotalLength();
		const points = Array.from({ length: 400 }, (_, at) =>
			path.getPointAtLength((at / 400) * length),
		);
		const { x, y } = points.reduce((a, b) => (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a));
		const place = path.getScreenCTM()!;
		const longer = 1 + away / (Math.hypot(x, y) * place.a);
		const onPage = new DOMPoint(x * longer, y * longer).matrixTransform(place);
		return { x: onPage.x, y: onPage.y };
	}, pixels);
}

async function centersOf(page: Page, selector: string) {
	const boxes = await page.locator(`[data-target] ${selector}`).all();
	const centers = boxes.map(async (box) => {
		const { x, y, width, height } = (await box.boundingBox())!;
		return { x: x + width / 2, y: y + height / 2 };
	});
	return Promise.all(centers);
}

test('completes a pair by mouse', async ({ page }) => {
	await openRange(page);
	await waitForTarget(page, '.target-pair');
	const [first, second] = await centersOf(page, '.target-pair .target-body');
	await page.mouse.click(first!.x, first!.y);
	await expect(page.locator('.target-ring')).toHaveCount(1);
	await expect(page.getByTestId('range-stage')).not.toContainText('Pair');
	await page.mouse.click(second!.x, second!.y);
	await expect(page.getByTestId('range-stage')).toContainText('Pair');
	await expect(page.locator('[data-target] .target-pair')).toHaveCount(0);
});

test('hits the head of a runner while holding to fire', async ({ page }) => {
	await openRange(page, { 'auto-reload': 1, 'hold-to-fire': 1 });
	await waitForTarget(page, '.target-runner .target-head');
	const runner = page.locator('[data-target]').filter({ has: page.locator('.target-runner') });
	const stage = (await page.getByTestId('range-stage').boundingBox())!;
	// The press itself is a shot too, and it goes to an empty corner.
	await page.mouse.move(stage.x + 2, stage.y + 2);
	await page.mouse.down();
	// A held shot comes every 5 ticks or less.
	for (let tick = 0; tick < 5 && (await runner.count()) > 0; tick++) {
		const [head] = await centersOf(page, '.target-runner .target-head');
		await page.mouse.move(head!.x, head!.y);
		await page.clock.runFor(100);
	}
	await expect(runner).toHaveCount(0);
	await expect(page.locator('.impact-head')).toHaveCount(1);
});

for (const level of [0, 3, 5]) {
	test(`never misses what it shows, with Forgiving Hitbox at level ${level}`, async ({ page }) => {
		await openRange(page, level > 0 ? { 'forgiving-hitbox': level } : {});
		const stage = page.getByTestId('range-stage');
		for (const part of ['head', 'body'] as const) {
			await waitForTarget(page, `path.target-${part}`);
			// The rules count hits by circles, so nothing nearer to the center can miss either.
			const { x, y } = await farthestPointOf(page, part, -0.05);
			await page.mouse.click(x, y);
			await expect(stage).toContainText('+');
			await expect(stage).not.toContainText('Miss');
			await page.clock.runFor(1000);
		}
	});
}

for (const level of [0, 3, 5]) {
	test(`draws every head at its own size at Hitbox level ${level}`, async ({ page }) => {
		await openRange(page, level > 0 ? { 'forgiving-hitbox': level } : {});
		const stage = (await page.getByTestId('range-stage').boundingBox())!;
		for (const type of ['.target', '.target-pair', '.target-runner']) {
			await waitForTarget(page, `${type} path.target-head`);
			const pixels = await page
				.locator(`[data-target] ${type} path.target-head`)
				.first()
				.evaluate((head) => (head as SVGPathElement).getScreenCTM()!.a);
			expect((pixels / stage.width) * RANGE_WIDTH, type).toBeCloseTo(3);
		}
	});
}

for (const [level, result] of [
	[0, 'miss'],
	[3, 'head'],
] as const) {
	test(`shows a hole that touches the head as a ${result} at Hitbox level ${level}`, async ({
		page,
	}) => {
		await openRange(page, level > 0 ? { 'forgiving-hitbox': level } : {});
		await waitForTarget(page, 'path.target-head');
		// The hole has a radius of 0.9, so it still touches the farthest corner.
		const { x, y } = await farthestPointOf(page, 'head', 0.85);
		await page.mouse.click(x, y);
		await expect(page.locator(`.impact-${result}`)).toHaveCount(1);
	});
}

test('fells a plate with three presses of its lane key', async ({ page }) => {
	await openRange(page);
	await page.getByRole('radio', { name: 'Five lanes' }).check();
	await waitForTarget(page, '.target-steel');
	const lane = page.getByRole('button', { name: '3 hits' });
	const key = /Lane (\d)/.exec((await lane.getAttribute('aria-label'))!)![1]!;
	const plate = page.locator('[data-target] .target-steel');
	await page.keyboard.press(key);
	await expect(page.getByRole('button', { name: `Lane ${key}, target up, 2 hits` })).toBeVisible();
	await page.keyboard.press(key);
	await expect(plate).toHaveCount(1);
	await page.keyboard.press(key);
	await expect(plate).toHaveCount(0);
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('hits a runner with a tap on it', async ({ page }) => {
		await openRange(page);
		await waitForTarget(page, '.target-runner .target-body');
		const [runner] = await centersOf(page, '.target-runner .target-body');
		await page.clock.runFor(100);
		const [moved] = await centersOf(page, '.target-runner .target-body');
		expect(Math.abs(moved!.x - runner!.x)).toBeGreaterThan(1);
		await page.touchscreen.tap(moved!.x, moved!.y);
		await expect(page.locator('[data-target] .target-runner')).toHaveCount(0);
		await expect(page.getByTestId('range-stage')).toContainText('+');
	});

	test('has 1.5 seconds for a pair in five lanes too', async ({ page }) => {
		await openRange(page);
		await page.getByRole('radio', { name: 'Five lanes' }).check();
		// The choice is below the range, so the page has scrolled.
		await page.getByRole('heading', { name: 'Aim range' }).scrollIntoViewIfNeeded();
		await waitForTarget(page, '.target-pair');
		const [first, second] = await centersOf(page, '.target-pair .target-body');
		await page.touchscreen.tap(first!.x, first!.y);
		await page.clock.runFor(1400);
		await page.touchscreen.tap(second!.x, second!.y);
		await expect(page.getByTestId('range-stage')).toContainText('Pair');
	});
});
