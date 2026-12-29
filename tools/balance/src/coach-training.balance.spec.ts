import { loadContent } from '@cscremental/content/node';
import { advance, num, SEATS, TICKS_PER_SECOND } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { expect, it } from 'vitest';
import { play } from './play.ts';
import { PLAYERS } from './players.ts';

const shipped = loadContent();

it('leaves recruit training to the player, even late in a run', () => {
	const start = {
		...samples.lateGame,
		permanent: { ...samples.lateGame.permanent, coachUnlocked: true, coachEnabled: true },
	};
	const before = SEATS.map((seat) => start.run.recruits[seat]!.trainingLevel);
	const { state } = advance(start, shipped, 120 * TICKS_PER_SECOND);
	expect(SEATS.map((seat) => state.run.recruits[seat]?.trainingLevel)).toEqual(before);
});

it('does not train recruits for almost nothing in the first run', () => {
	const { ascendedAt, samples: minutes } = play(shipped, PLAYERS.idle, {
		minutes: 240,
		seed: 'balance',
	});
	expect(ascendedAt).not.toBeNull();
	const richest = minutes.reduce((most, { money }) => (money.gt(most) ? money : most), num(0));
	const cheapest = num(shipped.seats.get('entry')!.baseCost);
	expect(cheapest.gt(richest.mul(1e-13))).toBe(true);
});
