import type { Content, Item, Rarity, TreeNode } from '@cscremental/content';
import { loadContent } from '@cscremental/content/node';
import { RARITIES, type GameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { Person } from './person.ts';
import { playLongGame, powerOf } from './long-game.ts';
import { PLAYERS } from './players.ts';
import { average, describeMiss, TARGETS, within } from './targets.ts';

/** Added to the items and the tree of a player: every level carries a team one circuit further. */
const POWER: TreeNode = {
	id: 'test-power',
	name: 'Power',
	description: 'Test content',
	branch: 'team',
	cost: '1',
	repeat: { costGrowth: 1 },
	requires: [],
	modifiers: [{ stat: 'income', op: 'multiply', value: String(4 / 3) }],
	unlocks: [],
};
const THOUSANDFOLD = Math.round(Math.log(1000) / Math.log(4 / 3));

interface Run {
	readonly minutes: number;
	/** The highest circuit finished. */
	readonly circuit: number;
}

/** The idle player signs, buys and enters cups until the tree ascends by itself. */
function untilAscended(from: GameState, content: Content): Run {
	let ended: Run | null = null;
	const person = new Person(
		content,
		PLAYERS.idle,
		'circuits',
		(events) => {
			for (const event of events) {
				if (event.type !== 'ascended') continue;
				ended = { minutes: person.second / 60, circuit: event.previousRun.circuit - 1 };
			}
		},
		from,
	);
	for (let second = 1; second <= 3 * 60 * 60 && !ended; second++) person.playSecond();
	if (!ended) throw new Error('The run never ended');
	return ended;
}

/**
 * The run after 20 ascensions, with the items and the tree that the player has by then. It uses the
 * average of several players, because the cases opened during a single run can make it much longer or
 * shorter than the next one.
 */
describe('a later run without any input', () => {
	const shipped = loadContent();
	const content: Content = { ...shipped, tree: new Map([...shipped.tree, [POWER.id, POWER]]) };
	const players = Array.from({ length: 10 }, (_, index) => {
		const seed = index === 0 ? 'circuits' : `circuits-${index}`;
		const options = { seed, until: { ascensions: 20 }, hours: 40 };
		const { end } = playLongGame(shipped, PLAYERS.idle, options);
		const { permanent } = end;
		const treeLevels = { ...permanent.treeLevels, [POWER.id]: THOUSANDFOLD };
		return {
			before: untilAscended(end, content),
			after: untilAscended({ ...end, permanent: { ...permanent, treeLevels } }, content),
		};
	});

	it.each(['before', 'after'] as const)('lasts as long as designed (%s more power)', (when) => {
		const minutes = average(players.map((player) => player[when].minutes));
		expect(describeMiss(TARGETS.laterRunMinutes, minutes)).toBeNull();
	});

	it('goes further with more power instead of ending sooner', () => {
		const further = average(players.map(({ before, after }) => after.circuit - before.circuit));
		expect(describeMiss(TARGETS.thousandfoldCircuits, further)).toBeNull();
		const length = average(players.map(({ before, after }) => after.minutes / before.minutes));
		expect(describeMiss(TARGETS.thousandfoldLength, length)).toBeNull();
	});
});

/** The same with better items instead of a stronger tree. Items count more with every rank. */
describe('better items', () => {
	const shipped = loadContent();
	/** Each item is worth one rarity more, so all five slots together make about 400 times as much. */
	const better: Content = {
		...shipped,
		items: new Map([...shipped.items].map(([id, item]) => [id, { ...item, rarity: next(item) }])),
	};
	const players = Array.from({ length: 6 }, (_, index) => {
		const options = { seed: `items-${index}`, until: { ascensions: 20 }, hours: 40 };
		const { end } = playLongGame(shipped, PLAYERS.idle, options);
		return {
			before: untilAscended(end, shipped),
			after: untilAscended(end, better),
			gained: powerOf(end, better).strength - powerOf(end, shipped).strength,
		};
	});

	it('carry every team as many circuits further as they are worth', () => {
		for (const { before, after, gained } of players) {
			expect(gained).toBeGreaterThan(10);
			expect(Math.abs(after.circuit - before.circuit - gained)).toBeLessThanOrEqual(3);
		}
	});

	it('leave runs about as long as before', () => {
		const length = average(players.map(({ before, after }) => after.minutes / before.minutes));
		const name = 'Run length with better items, compared with before';
		expect(describeMiss(within(15, { name, model: 1 }), length)).toBeNull();
	});
});

function next({ rarity }: Item): Rarity {
	return RARITIES[RARITIES.indexOf(rarity) + 1] ?? rarity;
}
