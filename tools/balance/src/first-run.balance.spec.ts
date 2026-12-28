import { loadContent } from '@cscremental/content/node';
import { createGameState, cupsUntilRank } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { averageAimingShare, play } from './play.ts';
import { PLAYERS } from './players.ts';
import { describeMiss, TARGETS } from './targets.ts';

const content = loadContent();
const options = { minutes: 240, seed: 'balance' };

describe('first run of a typical player', () => {
	const report = play(content, PLAYERS.typical, options);

	it('uses only rules that exist', () => {
		expect(report.notBuilt).toEqual([]);
	});

	it('opens every case, because items add power', () => {
		const opened = report.moments.filter(({ event }) => event.type === 'casesOpened').length;
		// One free case, and what the Coach buys once the team is full.
		expect(opened).toBeGreaterThan(5);
	});

	it('fills the team and ascends on time', () => {
		expect(describeMiss(TARGETS.typicalSubOut, report.teamCompletedAt)).toBeNull();
		expect(describeMiss(TARGETS.typicalAscension, report.ascendedAt)).toBeNull();
	});

	it('earns mostly from aiming at first, and less and less after that', () => {
		expect(describeMiss(TARGETS.aimingShare, averageAimingShare(report, 28, 32))).toBeNull();

		const shares = [31, 41, 51, 61].map((from) => averageAimingShare(report, from, from + 9)!);
		expect(shares).toEqual(shares.toSorted((a, b) => b - a));
	});
});

describe('first run of an idle player', () => {
	it('ascends on time once the full team plays alone', () => {
		const report = play(content, PLAYERS.idle, options);
		expect(report.notBuilt).toEqual([]);
		expect(describeMiss(TARGETS.idleAscension, report.ascendedAt)).toBeNull();
	});

	it('never fills the team after stopping at minute 15', () => {
		const player = { ...PLAYERS.typical, stopsAiming: 15 };
		// Twice as long as it takes with aiming. The long test waits for ten hours.
		const report = play(content, player, { ...options, minutes: 120 });
		expect(report.teamCompletedAt).toBeNull();
	});
});

it('raises ranks after the intended number of cups', () => {
	const cups = (rank: Parameters<typeof cupsUntilRank>[3]) =>
		cupsUntilRank(createGameState('balance'), content, 'entry', rank);
	expect(describeMiss(TARGETS.regularCups, cups('regular'))).toBeNull();
	expect(describeMiss(TARGETS.contenderCups, cups('contender'))).toBeNull();
	expect(describeMiss(TARGETS.starCups, cups('star'))).toBeNull();
	expect(describeMiss(TARGETS.legendCups, cups('legend'))).toBeNull();
});
