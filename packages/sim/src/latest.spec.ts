import { buildContent, type Content } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { contentFiles } from './content.fixture.ts';
import { teamIncome } from './income.ts';
import { itemModifiers, itemPower } from './items/index.ts';
import { keepLatest } from './latest.ts';
import { aimUpgradeModifiers } from './range/index.ts';
import { traitModifiers } from './recruits/index.ts';
import { squadIncomeMultiplier } from './squad/income.ts';
import { samples } from './samples.fixture.ts';
import { createGameState, SEATS, SLOTS, type GameState } from './state.ts';
import { ownedNodes, treeModifiers } from './tree/index.ts';

/** The sample content has no side effects of items and no node for the income of new recruits. */
const content = buildContent({
	...contentFiles,
	...Object.fromEntries(
		Object.entries(contentFiles)
			.filter(([path]) => path.startsWith('items/'))
			.map(([path, item], index) => [
				path,
				{
					...(item as object),
					sideEffect: { stat: 'hitPay', op: 'add', value: String(index + 1) },
				},
			]),
	),
	'tree/income.json': {
		...(contentFiles['tree/income.json'] as object),
		modifiers: [
			{ stat: 'income', op: 'multiply', value: '2' },
			{ stat: 'startingIncome', op: 'multiply', value: '3' },
		],
	},
});

const { twoRecruits } = samples;
/** Early in a later run, when the first levels of new recruits still count. */
const secondRun: GameState = {
	...twoRecruits,
	permanent: { ...twoRecruits.permanent, ascensions: 1, treeLevels: { income: 1 } },
};

const KEPT: Record<string, (state: GameState, content: Content) => unknown> = {
	teamIncome,
	itemPower,
	itemModifiers,
	aimUpgradeModifiers,
	traitModifiers,
	squadIncomeMultiplier,
	ownedNodes,
	treeModifiers,
};

/** Every state that has one part of `to`, or one part of its recruits, and is otherwise `from`. */
function eachPartReplaced(from: GameState, to: GameState): GameState[] {
	const sections = (['run', 'permanent', 'session'] as const).flatMap((section) =>
		Object.entries(to[section]).map(([key, value]: [string, unknown]) => ({
			...from,
			[section]: { ...from[section], [key]: value },
		})),
	);
	const recruits = SEATS.flatMap((seat) => {
		const [recruit, other] = [from.run.recruits[seat], to.run.recruits[seat]];
		if (!recruit || !other) return [];
		const { caliber, trainingLevel, traitId } = other;
		const changes = [
			{ caliber },
			{ trainingLevel },
			{ traitId },
			...SLOTS.map((favouriteSlot) => ({ favouriteSlot })),
		];
		return changes.map((change) => ({
			...from,
			run: { ...from.run, recruits: { ...from.run.recruits, [seat]: { ...recruit, ...change } } },
		}));
	});
	return [...sections, ...recruits] as GameState[];
}

describe('keeping the latest result', () => {
	it('computes again only when a part changes', () => {
		let computed = 0;
		const cups = keepLatest(
			({ run }) => [run.cupsWon],
			({ run }) => {
				computed++;
				return run.cupsWon;
			},
		);
		const state = createGameState('latest');
		const later = { ...state, run: { ...state.run, tick: 5 } };
		const won = { ...state, run: { ...state.run, cupsWon: 1 } };
		expect([cups(state, content), cups(later, content)]).toEqual([0, 0]);
		expect(computed).toBe(1);
		expect([cups(won, content), cups(state, content)]).toEqual([1, 0]);
		expect(computed).toBe(3);
	});

	it.each(Object.keys(KEPT))('%s never misses a change', (name) => {
		const read = KEPT[name]!;
		const states = [...Object.values(samples), secondRun];
		let changes = 0;
		for (const from of states) {
			for (const to of states) {
				for (const changed of eachPartReplaced(from, to)) {
					const before = read(from, content);
					const kept = read(changed, content);
					// Another content object always computes everything again.
					const computed = read(changed, { ...content });
					expect(kept).toEqual(computed);
					if (kept !== before) changes++;
				}
			}
		}
		expect(changes).toBeGreaterThan(0);
	});
});
