import { loadContent } from '@cscremental/content/node';
import { serializeGame } from '@cscremental/save';
import { createGameState } from '@cscremental/sim';
import type { Page } from '@playwright/test';
import { expect, test } from './test.ts';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const content = loadContent();
const [season] = content.seasons.values();
/** One of each kind that belong together. */
const signature = [...content.cosmetics.keys()].filter((id) => id.endsWith('-courtyard'));
const targetLooks = [...content.cosmetics.values()].filter(({ kind }) => kind === 'targetLook');
const targetNodes = [...content.tree.values()].filter(({ unlocks }) =>
	unlocks.some((unlock) => ['plateTargets', 'pairTargets', 'runnerTargets'].includes(unlock)),
);

const [alias] = content.aliases.keys();
const [trait] = content.traits.keys();

/** Opens a later run with every type of target. The seed decides what appears. */
async function open(page: Page, screen: string, cosmeticIds: readonly string[]): Promise<void> {
	const { run, permanent, ...rest } = createGameState('looks');
	const looks = cosmeticIds.map((id) => [content.cosmetics.get(id)!.kind, id]);
	const recruit = {
		aliasId: alias!,
		favouriteSlot: 'sidearm',
		traitId: trait!,
		caliber: 1500,
		trainingLevel: 1,
	} as const;
	const state = {
		...rest,
		run: {
			...run,
			cupsWon: 1,
			recruits: { ...run.recruits, support: recruit },
			upgradeLevels: { 'extra-targets': 4 },
		},
		permanent: {
			...permanent,
			ascensions: 1,
			unopenedCases: { [season!.caseId]: 1 },
			treeLevels: Object.fromEntries(targetNodes.map(({ id }) => [id, 1])),
			tours: {
				rng: [1, 2, 3, 4] as const,
				contracts: [],
				swapUsed: false,
				seasons: {},
				offSeason: { marks: 0, weekly: null },
				itemChoices: [],
				looks: Object.fromEntries(looks) as Record<string, string>,
			},
		},
	};
	const save = serializeGame(state, Date.parse('2027-01-01T11:59:59Z'));
	await page.addInitScript((text) => {
		window.localStorage.setItem('cscremental/save', text);
		window.sessionStorage.setItem('cscremental/title-seen', 'yes');
	}, save);
	await page.goto(`/#${screen}`);
}

/** Waits for a target that is fully inside the range, and shoots it. */
async function hitTarget(page: Page): Promise<void> {
	const stage = (await page.getByTestId('range-stage').boundingBox())!;
	const body = page.locator('[data-target] .target-body').first();
	for (let tick = 0; tick < 300; tick++) {
		await page.clock.runFor(100);
		if ((await body.count()) === 0) continue;
		const { x, y, width, height } = (await body.boundingBox())!;
		if (x < stage.x || x + width > stage.x + stage.width) continue;
		await page.mouse.click(x + width / 2, y + height / 2);
		return;
	}
	throw new Error('No target appeared');
}

test('shows the chosen looks on the range', async ({ page }) => {
	await open(page, 'range', signature);
	await hitTarget(page);
	const effect = page.locator('.range-stage .hit-tiles');
	await expect(effect).toHaveCount(1);
	// Without motion it stays for a while, and must not hide the next target.
	await expect(effect).toHaveCSS('opacity', '0.3');
	await expect(page.locator('.range-stage .look-courtyard').first()).toBeAttached();
	await expect(page.locator('.impact-ring')).toHaveCount(0);
});

test('keeps the normal look for every kind without a choice', async ({ page }) => {
	await open(page, 'range', ['long-noon-target-clay']);
	await hitTarget(page);
	await expect(page.locator('.range-stage .look-clay').first()).toBeAttached();
	await expect(page.locator('.impact-ring')).toHaveCount(1);
});

test('shows the chosen badge frame', async ({ page }) => {
	await open(page, 'team/recruits', signature);
	await expect(page.locator('.recruit-card .badge .tour-line-tile')).toHaveCount(1);
});

test('opens the Tour case with its own look', async ({ page }) => {
	await open(page, 'cases', []);
	await expect(page.locator('.case-long-noon')).toBeVisible();
	await page.getByRole('button', { name: 'Open case' }).click();
	await expect(page.getByTestId('reveal').locator('.case-long-noon')).toBeVisible();
});

test('shows the crest of the rival beside its name', async ({ page }) => {
	await open(page, 'tour', []);
	const { name, rival } = season!.cup!;
	const cup = page.getByRole('region', { name });
	await expect(cup).toContainText(rival.name);
	await expect(cup.locator('.rival-crest')).toBeVisible();
});

test('keeps every target in its place and size with every look', async ({ page }) => {
	/** Everything on the range over 30 seconds. */
	const watch = async (cosmeticIds: readonly string[]) => {
		await page.goto('/icon.svg');
		await open(page, 'range', cosmeticIds);
		await expect(page.getByTestId('range-stage')).toBeVisible();
		const seen: string[] = [];
		for (let step = 0; step < 60; step++) {
			await page.clock.runFor(500);
			seen.push(
				...(await page.locator('[data-target]').evaluateAll((targets) =>
					targets.map((target) => {
						const { x, y, width, height } = target.getBoundingClientRect();
						const type = ['pair', 'runner', 'hits'].find((name) =>
							target.querySelector(`.target-${name}`),
						);
						return [type ?? 'standard', ...[x, y, width, height].map(Math.round)].join(' ');
					}),
				)),
			);
		}
		return seen;
	};
	const normal = await watch([]);
	for (const type of ['standard', 'pair', 'runner', 'hits']) {
		expect(normal.some((target) => target.startsWith(type))).toBe(true);
	}
	for (const { id } of targetLooks) expect(await watch([id])).toEqual(normal);
});
