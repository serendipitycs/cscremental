import type { Content, TreeNode } from '@cscremental/content';
import { loadContent } from '@cscremental/content/node';
import {
	advance,
	createGameState,
	num,
	SEATS,
	TICKS_PER_SECOND,
	type GameState,
} from '@cscremental/sim';
import { expect, it } from 'vitest';
import { play } from './play.ts';
import { PLAYERS } from './players.ts';

const shipped = loadContent();

/** Every level carries a team one circuit further, as items and the tree would. */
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

it('gets a recruit to level 40 within two minutes of a late run without any input', () => {
	const content: Content = { ...shipped, tree: new Map([[POWER.id, POWER]]) };
	const fresh = createGameState('coach-training');
	const start: GameState = {
		...fresh,
		permanent: {
			...fresh.permanent,
			treeLevels: { [POWER.id]: 80 },
			ascensions: 20,
			bestCircuit: 60,
			subOutUnlocked: true,
			coachUnlocked: true,
			coachEnabled: true,
		},
	};
	const { state } = advance(start, content, 120 * TICKS_PER_SECOND);
	// Far enough that training no longer raises income.
	expect(state.run.startCircuit).toBeGreaterThan(57);
	// Contracts ask for up to level 40.
	for (const seat of SEATS) {
		expect(state.run.recruits[seat]?.trainingLevel).toBeGreaterThanOrEqual(40);
	}
});

it('keeps almost free training out of the first run', () => {
	const { ascendedAt, samples } = play(shipped, PLAYERS.idle, { minutes: 240, seed: 'balance' });
	expect(ascendedAt).not.toBeNull();
	const richest = samples.reduce((most, { money }) => (money.gt(most) ? money : most), num(0));
	const cheapest = num(shipped.seats.get('entry')!.baseCost);
	// The Coach waits until training costs a 1e16th of the cash, which is far away.
	expect(cheapest.gt(richest.mul(1e-13))).toBe(true);
});
