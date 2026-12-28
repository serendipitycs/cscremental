import type { Content, TreeNode } from '@cscremental/content';
import { loadContent } from '@cscremental/content/node';
import { advance, createGameState, TICKS_PER_SECOND, type GameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { describeMiss, TARGETS } from './targets.ts';

/**
 * Stands in for items and the tree: every level carries a team one circuit further. It counts at every
 * rank, so the climb takes longer than with real items, which get stronger on the way.
 */
const POWER: TreeNode = {
	id: 'test-power',
	name: 'Power',
	description: 'Test content',
	branch: 'team',
	cost: '1',
	repeat: { costGrowth: 1 },
	requires: [],
	modifiers: [{ stat: 'income', op: 'multiply', value: String(4 / 3) }],
	unlocks: ['automaticAscending'],
};

interface Run {
	readonly minutes: number;
	/** The highest circuit finished. */
	readonly circuit: number;
}

/** One run of an idle player who has ascended before. It ends when the tree ascends by itself. */
function idleRun(circuits: number): Run {
	const shipped = loadContent();
	const content: Content = { ...shipped, tree: new Map([...shipped.tree, [POWER.id, POWER]]) };
	const fresh = createGameState('circuits');
	let state: GameState = {
		...fresh,
		permanent: {
			...fresh.permanent,
			treeLevels: { [POWER.id]: circuits },
			ascensions: 20,
			bestCircuit: 60,
			subOutUnlocked: true,
			coachUnlocked: true,
		},
	};
	for (let second = 1; second <= 3 * 60 * 60; second++) {
		const result = advance(state, content, TICKS_PER_SECOND);
		state = result.state;
		for (const event of result.events) {
			if (event.type !== 'ascended') continue;
			return { minutes: second / 60, circuit: event.previousRun.circuit - 1 };
		}
	}
	throw new Error('The run never ended');
}

describe('a later run without any input', () => {
	const before = idleRun(60);
	const thousandfold = Math.round(Math.log(1000) / Math.log(4 / 3));
	const after = idleRun(60 + thousandfold);

	it.each([before, after])('lasts as long as designed (up to Circuit $circuit)', (run) => {
		expect(describeMiss(TARGETS.laterRunMinutes, run.minutes)).toBeNull();
	});

	it('goes further with more power instead of ending sooner', () => {
		const further = after.circuit - before.circuit;
		expect(describeMiss(TARGETS.thousandfoldCircuits, further)).toBeNull();
		const length = after.minutes / before.minutes;
		expect(describeMiss(TARGETS.thousandfoldLength, length)).toBeNull();
	});
});
