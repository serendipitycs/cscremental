import { loadContent } from '@cscremental/content/node';
import { createGameState, cupsUntilRank } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { averageAimingShare, play, type PlayReport } from './play.ts';
import { PLAYERS, type Player } from './players.ts';
import { average, describeMiss, TARGETS, within, type Target } from './targets.ts';

const content = loadContent();
/** In milliseconds, for a test that plays many games. Slow machines take over 30 seconds. */
const MANY_GAMES = 120_000;
const options = { minutes: 240, seed: 'balance' };

describe('a first run, on average', () => {
	/** Drops and traits are luck, so one run says little. Any change to the rolls makes these new runs. */
	const seeds = Array.from({ length: 8 }, (_, index) => `balance-${index}`);
	const playAll = (player: Player) => {
		const reports = seeds.map((seed) => play(content, player, { ...options, seed }));
		expect(reports.flatMap(({ notBuilt }) => notBuilt)).toEqual([]);
		return reports;
	};
	const expectOnTarget = (target: Target, values: readonly (number | null)[]) => {
		const reached = values.map((value) => value ?? Infinity);
		expect(describeMiss(target, average(reached))).toBeNull();
	};
	const ascensions = (reports: readonly PlayReport[]) =>
		reports.map(({ ascendedAt }) => ascendedAt);

	it(
		'is on target for a typical player',
		() => {
			const reports = playAll(PLAYERS.typical);
			const teams = reports.map(({ teamCompletedAt }) => teamCompletedAt);
			expectOnTarget(TARGETS.typicalSubOut, teams);
			expectOnTarget(TARGETS.typicalAscension, ascensions(reports));
			const aimingShares = reports.map((report) => averageAimingShare(report, 28, 32));
			expectOnTarget(TARGETS.aimingShare, aimingShares);
		},
		MANY_GAMES,
	);

	it(
		'is on target for an idle player',
		() => {
			expectOnTarget(TARGETS.idleAscension, ascensions(playAll(PLAYERS.idle)));
		},
		MANY_GAMES,
	);

	it.each([
		{ name: 'beginner', model: 121 },
		{ name: 'expert', model: 54 },
	] as const)(
		'is on target for the $name',
		({ name, model }) => {
			const target = within(15, { name: `First ascension of the ${name}, in minutes`, model });
			expectOnTarget(target, ascensions(playAll(PLAYERS[name])));
		},
		MANY_GAMES,
	);
});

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

	it('never waits more than 8 minutes without a purchase', () => {
		const wait = report.longestWait.to - report.longestWait.from;
		expect(wait).toBeLessThanOrEqual(8);
	});

	it('earns less and less of its income from aiming after minute 30', () => {
		const shares = [31, 41, 51, 61].map((from) => averageAimingShare(report, from, from + 9)!);
		expect(shares).toEqual(shares.toSorted((a, b) => b - a));
	});
});

describe('first run of an idle player', () => {
	it('leaves buying cases to the Coach once the full team plays alone', () => {
		const report = play(content, PLAYERS.idle, options);
		expect(report.teamCompletedAt).not.toBeNull();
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
