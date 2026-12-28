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
		// The free case of the Duo Cup, and what the player and the Coach buy after that.
		expect(opened).toBeGreaterThan(5);
	});

	it('fills the team and ascends on time', () => {
		expect(describeMiss(TARGETS.typicalSubOut, report.teamCompletedAt)).toBeNull();
		expect(describeMiss(TARGETS.typicalAscension, report.ascendedAt)).toBeNull();
	});

	it('never waits more than 8 minutes without a purchase', () => {
		const wait = report.longestWait.to - report.longestWait.from;
		expect(wait).toBeLessThanOrEqual(8);
	});

	it('earns mostly from aiming at first, and less and less after that', () => {
		expect(describeMiss(TARGETS.aimingShare, averageAimingShare(report, 28, 32))).toBeNull();

		const shares = [31, 41, 51, 61].map((from) => averageAimingShare(report, from, from + 9)!);
		expect(shares).toEqual(shares.toSorted((a, b) => b - a));
	});
});

describe('first run of a beginner and of an expert', () => {
	it('ascends on time as a beginner', () => {
		const report = play(content, PLAYERS.beginner, options);
		expect(report.notBuilt).toEqual([]);
		expect(report.ascendedAt).not.toBeNull();
		expect(report.ascendedAt!).toBeGreaterThanOrEqual(121 * 0.85);
		expect(report.ascendedAt!).toBeLessThanOrEqual(121 * 1.15);
	});

	it('ascends on time as an expert', () => {
		const report = play(content, PLAYERS.expert, options);
		expect(report.notBuilt).toEqual([]);
		expect(report.ascendedAt).not.toBeNull();
		expect(report.ascendedAt!).toBeGreaterThanOrEqual(54 * 0.85);
		expect(report.ascendedAt!).toBeLessThanOrEqual(54 * 1.15);
	});
});

describe('first run of an idle player', () => {
	it('ascends on time once the full team plays alone', () => {
		const report = play(content, PLAYERS.idle, options);
		expect(report.notBuilt).toEqual([]);
		expect(describeMiss(TARGETS.idleAscension, report.ascendedAt)).toBeNull();

		// Nobody else buys cases by then, and only the first circuit still gives one for free.
		const byCoach = report.moments.filter(
			({ event, minute }) => event.type === 'casesOpened' && minute > report.teamCompletedAt!,
		);
		expect(byCoach.length).toBeGreaterThan(3);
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
