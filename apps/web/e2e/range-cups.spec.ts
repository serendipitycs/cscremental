import { loadContent } from '@cscremental/content/node';
import { formatWait } from '@cscremental/format';
import { serializeGame } from '@cscremental/save';
import { createGameState, nextCup, num, TICKS_PER_SECOND, type GameState } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test.ts';

const content = loadContent();
/** Where `test.ts` stops the clock. A save from time 0 looks like a year away once time moves. */
const NOW = new Date('2027-01-01T12:00:01Z').getTime();

const targetNodes = [...content.tree.values()].filter(({ unlocks }) =>
	unlocks.some((unlock) => ['plateTargets', 'pairTargets', 'runnerTargets'].includes(unlock)),
);

test.use({ contextOptions: { reducedMotion: 'reduce' } });

async function openWith(page: Page, state: GameState, hash = '/#range') {
	await page.addInitScript(
		(save) => {
			window.localStorage.setItem('cscremental/save', save);
			window.sessionStorage.setItem('cscremental/title-seen', 'yes');
		},
		serializeGame(state, NOW),
	);
	await page.goto(hash);
}

/** A later run with a cup in progress and every target type unlocked. */
function rangeWithCup(elapsedTicks: number): GameState {
	const fresh = createGameState('range-cup-targets');
	const treeLevels = Object.fromEntries(targetNodes.map(({ id }) => [id, 1]));
	return {
		...fresh,
		run: {
			...fresh.run,
			cupsWon: 5,
			recruits: samples.fullTeam.run.recruits,
			activeCup: { elapsedTicks },
			upgradeLevels: { 'auto-reload': 1, 'hit-pay': 1, 'extra-targets': 4 },
		},
		permanent: {
			...fresh.permanent,
			ascensions: 1,
			bestCircuit: 1,
			subOutUnlocked: true,
			treeLevels,
		},
	};
}

/** Nothing in it is cut off, and the page doesn't scroll sideways. */
async function expectToFit(element: Locator) {
	const overflow = await element.evaluate((node) => {
		const root = document.documentElement;
		const parts = [node, ...node.querySelectorAll('*')];
		return {
			page: root.scrollWidth - root.clientWidth,
			right:
				Math.max(...parts.map((part) => part.getBoundingClientRect().right)) - root.clientWidth,
			text: node.scrollWidth - node.clientWidth,
			height: node.scrollHeight - node.clientHeight,
		};
	});
	for (const [side, pixels] of Object.entries(overflow)) {
		expect(pixels, side).toBeLessThanOrEqual(0);
	}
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

function overlaps(
	a: { x: number; y: number; width: number; height: number },
	b: { x: number; y: number; width: number; height: number },
): boolean {
	return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The bar sits with the title and stays clear of the range and every bot. */
async function expectCupBesideTitle(page: Page) {
	const cup = page.getByRole('region', { name: 'Cup' });
	const title = page.getByRole('heading', { name: 'Aim range', level: 1 });
	const stage = page.getByTestId('range-stage');
	await expect(cup).toBeVisible();
	const cupBox = (await cup.boundingBox())!;
	const titleBox = (await title.boundingBox())!;
	const stageBox = (await stage.boundingBox())!;
	expect(cupBox.y).toBeLessThan(stageBox.y);
	expect(cupBox.y + cupBox.height).toBeLessThanOrEqual(stageBox.y + 1);
	expect(overlaps(cupBox, stageBox)).toBe(false);
	// Same row as the title, or wrapped under it on a narrow phone.
	expect(cupBox.y).toBeLessThan(titleBox.y + titleBox.height + 48);
	for (const target of await page.locator('[data-target]').all()) {
		const box = await target.boundingBox();
		if (box) expect(overlaps(cupBox, box), 'cup covers a bot').toBe(false);
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
}

test('puts the cup bar beside the Aim range title', async ({ page }) => {
	await openWith(page, samples.twoRecruits);
	await expectCupBesideTitle(page);
	const title = (await page.getByRole('heading', { name: 'Aim range', level: 1 }).boundingBox())!;
	const cup = (await page.getByRole('region', { name: 'Cup' }).boundingBox())!;
	expect(cup.x).toBeGreaterThan(title.x + title.width - 1);
	expect(Math.abs(cup.y - title.y)).toBeLessThan(24);
});

test('keeps the cup bar off the bots on a phone', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await openWith(page, samples.twoRecruits);
	await page.clock.runFor(800);
	await expectCupBesideTitle(page);
});

test('keeps the cup bar off the bots on a narrow phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await openWith(page, samples.twoRecruits);
	await page.clock.runFor(800);
	await expectCupBesideTitle(page);
});

test('shows the time left of a running cup on the range', async ({ page }) => {
	await openWith(page, samples.twoRecruits);
	const running = nextCup(samples.twoRecruits, content)!;
	const left = formatWait(
		(running.ticks - samples.twoRecruits.run.activeCup!.elapsedTicks) / TICKS_PER_SECOND,
	);
	const cup = page.getByRole('region', { name: 'Cup' });
	await expect(cup).toContainText('Trio Cup');
	await expect(cup).toContainText(`${left} left`);
});

test('says when a cup on the range is won', async ({ page }) => {
	const ticks = nextCup(samples.twoRecruits, content)!.ticks;
	const nearWin: GameState = {
		...samples.twoRecruits,
		run: { ...samples.twoRecruits.run, activeCup: { elapsedTicks: ticks - 10 } },
		session: {
			...samples.twoRecruits.session,
			range: { ...samples.twoRecruits.session.range, ticksSinceShot: 100 },
		},
	};
	await openWith(page, nearWin);
	await expect(page.getByRole('region', { name: 'Cup' })).toContainText('1s left');
	const stage = page.getByTestId('range-stage');
	await page.clock.runFor(200);
	const head = page.locator('[data-target] .target-head').first();
	await expect(head).toBeVisible();
	const box = (await head.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.clock.runFor(1500);
	await expect(page.getByRole('status')).toContainText('Trio Cup won');
	await expect(stage).toBeVisible();
});

test('keeps plate, pair and runner targets while a cup runs', async ({ page }) => {
	const withCup = rangeWithCup(40);
	await openWith(page, withCup);
	const running = nextCup(withCup, content)!;
	const left = formatWait((running.ticks - 40) / TICKS_PER_SECOND);
	const cup = page.getByRole('region', { name: 'Cup' });
	await expect(cup).toContainText(`${left} left`);
	await waitForTarget(page, '.target-steel');
	await waitForTarget(page, '.target-pair');
	await waitForTarget(page, '.target-runner');
	const plate = page.locator('[data-target] .target-steel');
	const box = (await plate.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await expect(plate).toBeVisible();
	await expect(cup).toContainText('left');
});

test('says a cup is won while the new targets are on the range', async ({ page }) => {
	const started = rangeWithCup(0);
	const ticks = nextCup(started, content)!.ticks;
	const nearWin = rangeWithCup(ticks - 400);
	await openWith(page, nearWin);
	await expect(page.getByRole('region', { name: 'Cup' })).toContainText(
		`${formatWait(400 / TICKS_PER_SECOND)} left`,
	);
	await waitForTarget(page, '.target-runner');
	await waitForTarget(page, '.target-steel');
	const plate = page.locator('[data-target] .target-steel');
	const box = (await plate.boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.clock.runFor(40_000);
	await expect(page.getByRole('status')).toContainText('won');
	await expect(page.getByTestId('range-stage')).toBeVisible();
	await waitForTarget(page, '.target-steel');
});

for (const { win, circuit, bestCircuit, freeCases } of [
	{ win: 'a new best circuit', circuit: 3, bestCircuit: 2, freeCases: 'Free Warmup Case' },
	{ win: 'the best circuit again', circuit: 3, bestCircuit: 3, freeCases: null },
	{ win: 'skipped circuits', circuit: 5, bestCircuit: 2, freeCases: 'Free Warmup Case ×3' },
]) {
	test(`promises only the free cases that come with ${win}`, async ({ page }) => {
		const { run, permanent } = samples.fullTeam;
		const started: GameState = {
			...samples.fullTeam,
			run: { ...run, startCircuit: circuit, circuit, cupsWon: 0, activeCup: { elapsedTicks: 0 } },
			permanent: { ...permanent, ascensions: 1, bestCircuit },
		};
		const elapsedTicks = nextCup(started, content)!.ticks - 10;
		const nearWin = { ...started, run: { ...started.run, activeCup: { elapsedTicks } } };
		const rewards = ['×1.5 team income', `Opens the Circuit ${circuit} source`];
		if (freeCases) rewards.push(freeCases);
		const news = [`Circuit ${circuit} cup won`, ...rewards].join(' · ');

		await openWith(page, nearWin, '/#team/cups');
		const goal = page.getByRole('list', { name: 'What it brings' });
		await expect(goal.getByRole('listitem')).toHaveText(rewards);
		await expect(page.locator('.cups-ladder')).toContainText(rewards.join(' · '));
		await page.clock.runFor(1500);
		await expect(page.locator('.cups-news')).toHaveText(news);

		await page.goto('/#range');
		// Starts again from the save from before the win.
		await page.reload();
		await expect(page.getByRole('region', { name: 'Cup' })).toContainText('1s left');
		await page.clock.runFor(1500);
		await expect(page.locator('.range-cup-news')).toHaveText(news);
	});
}

for (const width of [320, 390]) {
	for (const { win, ascensions, bestCircuit, freeCases } of [
		{ win: 'first', ascensions: 0, bestCircuit: 0, freeCases: ['Free Warmup Case'] },
		{ win: 'later', ascensions: 1, bestCircuit: 1, freeCases: [] },
	]) {
		test(`fits the rewards of a ${win} Championship win at ${width} px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 844 });
			const { run, permanent } = samples.fullTeam;
			const started: GameState = {
				...samples.fullTeam,
				run: { ...run, startCircuit: 1, circuit: 1, cupsWon: 5, activeCup: { elapsedTicks: 0 } },
				permanent: { ...permanent, ascensions, bestCircuit },
			};
			const elapsedTicks = nextCup(started, content)!.ticks - 10;
			const nearWin = { ...started, run: { ...started.run, activeCup: { elapsedTicks } } };
			const rewards = ['×1.5 team income', ...freeCases, 'Lets you ascend'];
			const news = ['Championship won', ...rewards].join(' · ');

			await openWith(page, nearWin, '/#team/cups');
			const goal = page.getByRole('list', { name: 'What it brings' });
			await expect(goal.getByRole('listitem')).toHaveText(rewards);
			await expectToFit(goal);
			const row = page.locator('.cups-ladder li').filter({ hasText: 'Championship' });
			await expect(row).toContainText(rewards.join(' · '));
			await expectToFit(row);
			await page.clock.runFor(1500);
			await expect(page.locator('.cups-news')).toHaveText(news);
			await expectToFit(page.locator('.cups-news'));

			await page.goto('/#range');
			// Starts again from the save from before the win.
			await page.reload();
			await expect(page.getByRole('region', { name: 'Cup' })).toContainText('1s left');
			await page.clock.runFor(1500);
			await expect(page.locator('.range-cup-news')).toHaveText(news);
			await expectToFit(page.locator('.range-cup-news'));
		});
	}
}

test('says that Hold to Fire opens the first seat, then points to the team', async ({ page }) => {
	const ready: GameState = {
		...createGameState('hold'),
		run: {
			...createGameState('hold').run,
			money: num(2000),
			upgradeLevels: { 'auto-reload': 1, 'hit-pay': 1, 'extra-targets': 4 },
		},
	};
	await openWith(page, ready);
	const upgrade = page.getByRole('listitem').filter({ hasText: 'Hold to Fire' });
	const about = upgrade.getByRole('button', { name: 'special upgrade that opens the Entry seat' });
	const tip = upgrade.getByRole('tooltip');
	await expect(tip).toBeHidden();
	await about.hover();
	await expect(tip).toBeVisible();
	await expect(tip).toContainText('Opens the Entry seat, which starts the team.');
	await upgrade.getByRole('button', { name: /^Buy / }).click();
	await expect(upgrade).toContainText('Entry seat is open');
	// Not at once, so a second quick click on the button can't leave the range.
	await expect(upgrade.getByRole('link')).toHaveCount(0);
	await page.clock.runFor(1100);
	await upgrade.getByRole('link', { name: 'Recruit on Team' }).click();
	await expect(page.getByRole('heading', { name: 'Team', level: 1 })).toBeVisible();
});

test('keeps the running cup text about shooting after the player stops', async ({ page }) => {
	await openWith(page, samples.twoRecruits, '/#team/cups');
	const goal = page.locator('.cups-goal');
	await expect(goal).toContainText('This cup only moves on while you shoot');
	await page.clock.runFor(4000);
	await expect(goal).toContainText('This cup only moves on while you shoot');
	await expect(goal).not.toContainText('just let it run');
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

	test('shows the running cup without scrolling sideways', async ({ page }) => {
		await openWith(page, samples.twoRecruits);
		await expect(page.getByRole('region', { name: 'Cup' })).toContainText('Trio Cup');
		const width = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(width).toBeLessThanOrEqual(390);
	});

	test('hits a runner while a cup is running', async ({ page }) => {
		const withCup = rangeWithCup(40);
		await openWith(page, withCup);
		const cup = page.getByRole('region', { name: 'Cup' });
		await expect(cup).toContainText('left');
		await waitForTarget(page, '.target-runner .target-body');
		const runner = page.locator('[data-target] .target-runner .target-body').first();
		const first = (await runner.boundingBox())!;
		await page.clock.runFor(100);
		const moved = (await runner.boundingBox())!;
		await page.touchscreen.tap(moved.x + moved.width / 2, moved.y + moved.height / 2);
		expect(Math.abs(moved.x - first.x)).toBeGreaterThan(1);
		await expect(page.locator('[data-target] .target-runner')).toHaveCount(0);
		await expect(cup).toContainText('left');
		const width = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(width).toBeLessThanOrEqual(390);
	});

	test('says that Hold to Fire opens the first seat', async ({ page }) => {
		const ready: GameState = {
			...createGameState('hold'),
			run: {
				...createGameState('hold').run,
				money: num(2000),
				upgradeLevels: { 'auto-reload': 1, 'hit-pay': 1, 'extra-targets': 4 },
			},
		};
		await openWith(page, ready);
		const upgrade = page.getByRole('listitem').filter({ hasText: 'Hold to Fire' });
		await upgrade.getByRole('button', { name: 'special upgrade that opens the Entry seat' }).tap();
		await expect(upgrade.getByRole('tooltip')).toBeVisible();
		await expect(upgrade.getByRole('tooltip')).toContainText('Opens the Entry seat');
		await upgrade.getByRole('button', { name: /^Buy / }).tap();
		await page.clock.runFor(1100);
		await expect(upgrade.getByRole('link', { name: 'Recruit on Team' })).toBeVisible();
	});
});
