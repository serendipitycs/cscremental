import { loadContent } from '@cscremental/content/node';
import { expect, it } from 'vitest';
import { averageAimingShare, play } from './play.ts';
import { PLAYERS } from './players.ts';
import { describeMiss, forSingleRun, TARGETS, type Target } from './targets.ts';

const content = loadContent();
const seeds = Array.from({ length: 20 }, (_, index) => `long-${index}`);

const average = (values: readonly number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

/** The average shows how the game is tuned, but it can hide a single run that goes badly wrong. */
function expectOnTarget(target: Target, minutes: readonly number[]) {
	expect(describeMiss(target, average(minutes))).toBeNull();
	const misses = minutes.map((value) => describeMiss(forSingleRun(target), value));
	expect(misses.filter((miss) => miss !== null)).toEqual([]);
}

it('keeps the pace of a typical player over many runs', () => {
	const reports = seeds.map((seed) => play(content, PLAYERS.typical, { minutes: 240, seed }));
	const ascensions = reports.map(({ ascendedAt }) => ascendedAt ?? Infinity);
	const teams = reports.map(({ teamCompletedAt }) => teamCompletedAt ?? Infinity);
	const shares = reports.map((report) => averageAimingShare(report, 28, 32) ?? 0);
	expectOnTarget(TARGETS.typicalAscension, ascensions);
	expectOnTarget(TARGETS.typicalSubOut, teams);
	expect(describeMiss(TARGETS.aimingShare, average(shares))).toBeNull();
});

it('keeps the pace of an idle player over many runs', () => {
	const ascensions = seeds.map(
		(seed) => play(content, PLAYERS.idle, { minutes: 240, seed }).ascendedAt ?? Infinity,
	);
	expectOnTarget(TARGETS.idleAscension, ascensions);
});

it.each([15, 30])('never fills the team in ten hours after stopping at minute %d', (minute) => {
	const player = { ...PLAYERS.typical, stopsAiming: minute };
	const report = play(content, player, { minutes: 600, seed: 'balance' });
	expect(report.teamCompletedAt).toBeNull();
});
