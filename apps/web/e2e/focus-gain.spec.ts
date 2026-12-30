import { serializeGame } from '@cscremental/save';
import { createGameState, type GameState } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

// Real time moves CSS animations, even though the page's clock stands still.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const fresh = createGameState('focus');
const withUpgrades = (run: Partial<GameState['run']>): GameState => ({
	...fresh,
	run: { ...fresh.run, upgradeLevels: { 'extra-targets': 4 }, ...run },
});
const alone = withUpgrades({});
const withRecruit = withUpgrades({
	recruits: { ...fresh.run.recruits, entry: samples.twoRecruits.run.recruits.entry },
});

const gain = (page: Page) => page.locator('.range-focus-gain');
const meter = (page: Page) => page.locator('.meter', { has: page.getByLabel('Focus') });
const stage = (page: Page) => page.getByTestId('range-stage');

/** Opens the range and waits until several targets stand. */
async function openRange(page: Page, state: GameState) {
	const save = serializeGame(state, Date.parse('2027-01-01T11:59:59Z'));
	await page.addInitScript((text) => localStorage.setItem('cscremental/save', text), save);
	await page.goto('/');
	await page.getByRole('button', { name: 'Play' }).click();
	await expect(stage(page)).toBeVisible();
	await waitForTargets(page, 3);
}

async function waitForTargets(page: Page, count: number) {
	const targets = page.locator('[data-target]');
	for (let tick = 0; tick < 100; tick++) {
		if ((await targets.count()) >= count) return;
		await page.clock.runFor(100);
	}
	throw new Error(`Never saw ${count} targets`);
}

/** Hits this many targets without any time between the shots. The page sends the presses itself. */
const hitTargets = (page: Page, count: number) =>
	stage(page).evaluate((element, shots) => {
		const heads = [...element.querySelectorAll('[data-target] .target-head')].slice(0, shots);
		for (const head of heads) {
			const { x, y, width, height } = head.getBoundingClientRect();
			const pointer = {
				bubbles: true,
				pointerId: 1,
				pointerType: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse',
				clientX: x + width / 2,
				clientY: y + height / 2,
			};
			element.dispatchEvent(new PointerEvent('pointerdown', pointer));
			element.dispatchEvent(new PointerEvent('pointerup', pointer));
		}
	}, count);

/** Where everything around the gain is, without the width of the value, which counts up. */
const layout = (page: Page) =>
	page.locator('.range-status').evaluate((status) => ({
		parts: [status, ...status.querySelectorAll('.meter, .meter-label, .meter-track')].map(
			(part) => {
				const { x, y, width, height } = part.getBoundingClientRect();
				return [x, y, width, height];
			},
		),
		pageWidth: document.documentElement.scrollWidth,
	}));

/** Everything in the meter that the gain covers, measured on the letters and not on their boxes. */
const covered = (page: Page) =>
	meter(page).evaluate((element) => {
		const boxOf = (node: Node) => {
			const range = document.createRange();
			range.selectNodeContents(node);
			return range.getBoundingClientRect();
		};
		const gainBox = element.querySelector('.range-focus-gain')!.getBoundingClientRect();
		const others = {
			label: boxOf(element.querySelector('.meter-label')!.firstChild!),
			value: boxOf(element.querySelector(':scope > .number')!),
			bar: element.querySelector('.meter-track')!.getBoundingClientRect(),
		};
		return Object.entries(others)
			.filter(
				([, box]) =>
					gainBox.left < box.right &&
					gainBox.right > box.left &&
					gainBox.top < box.bottom &&
					gainBox.bottom > box.top,
			)
			.map(([name]) => name);
	});

test('never mentions Focus before the first recruit', async ({ page }) => {
	await openRange(page, alone);
	await hitTargets(page, 1);
	await expect(stage(page)).toContainText('+');
	await expect(page.locator('body')).not.toContainText('Focus');
	await expect(gain(page)).toHaveCount(0);

	await page.goto('/#team/cups');
	await expect(page.getByRole('heading', { name: 'Team income' })).toBeVisible();
	await expect(page.locator('body')).not.toContainText('Focus');
});

const SCREENS = {
	desktop: { viewport: { width: 1280, height: 800 } },
	phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
	'small phone': { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true },
};
for (const [name, options] of Object.entries(SCREENS)) {
	test.describe(`on a ${name}`, () => {
		test.use(options);

		test('shows the pay at the target and one Focus gain above the bar', async ({ page }) => {
			await openRange(page, withRecruit);
			const before = await layout(page);

			await hitTargets(page, 1);
			await expect(gain(page)).toHaveText(/^\+[\d.]+%$/);
			await expect(stage(page).locator('.impact-text')).toHaveText([/^\+[\d.]+$/]);
			expect(await covered(page)).toEqual([]);
			expect(await layout(page)).toEqual(before);

			// Faster than any player: several hits at the same moment.
			await waitForTargets(page, 3);
			await hitTargets(page, 3);
			await expect(stage(page).locator('.impact-text')).not.toHaveCount(1);
			await expect(gain(page)).toHaveCount(1);
			expect(await covered(page)).toEqual([]);
			expect(await layout(page)).toEqual(before);

			// It goes away without motion too.
			await page.clock.runFor(1000);
			await expect(gain(page)).toHaveCount(0);
			expect(await layout(page)).toEqual(before);
		});
	});
}

test.describe('with motion', () => {
	test.use({ contextOptions: { reducedMotion: 'no-preference' } });

	test('animates each gain, and never over the bar or its label', async ({ page }) => {
		await openRange(page, withRecruit);
		await hitTargets(page, 1);
		// Stops the animation at chosen moments, because it runs on real time.
		for (const time of [0, 60, 120, 300, 500, 640]) {
			const names = await gain(page).evaluate(
				(element, at) =>
					element.getAnimations().map((animation) => {
						animation.pause();
						animation.currentTime = at;
						return (animation as CSSAnimation).animationName;
					}),
				time,
			);
			expect(names).toEqual(['impact-rise']);
			expect(await covered(page), `after ${time} ms`).toEqual([]);
		}

		await waitForTargets(page, 1);
		await hitTargets(page, 1);
		const states = await gain(page).evaluateAll((elements) =>
			elements.map((element) => element.getAnimations().map(({ playState }) => playState)),
		);
		expect(states, 'the next gain starts its own animation').toEqual([['running']]);
	});
});
