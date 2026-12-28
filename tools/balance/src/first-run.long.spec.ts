import { loadContent } from '@cscremental/content/node';
import { expect, it } from 'vitest';
import { averageAimingShare, play } from './play.ts';
import { PLAYERS } from './players.ts';
import { describeMiss, TARGETS } from './targets.ts';

const content = loadContent();
const seeds = Array.from({ length: 20 }, (_, index) => `long-${index}`);

// Drops and traits are luck, so one run says little. Only the average shows how the game is tuned.
const average = (values: readonly number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

it('keeps the pace of a typical player over many runs', () => {
	const reports = seeds.map((seed) => play(content, PLAYERS.typical, { minutes: 240, seed }));
	const ascensions = reports.map(({ ascendedAt }) => ascendedAt ?? Infinity);
	const teams = reports.map(({ teamCompletedAt }) => teamCompletedAt ?? Infinity);
	const shares = reports.map((report) => averageAimingShare(report, 28, 32) ?? 0);
	expect(describeMiss(TARGETS.typicalAscension, average(ascensions))).toBeNull();
	expect(describeMiss(TARGETS.typicalSubOut, average(teams))).toBeNull();
	expect(describeMiss(TARGETS.aimingShare, average(shares))).toBeNull();
});

it('keeps the pace of an idle player over many runs', () => {
	const ascensions = seeds.map(
		(seed) => play(content, PLAYERS.idle, { minutes: 240, seed }).ascendedAt ?? Infinity,
	);
	expect(describeMiss(TARGETS.idleAscension, average(ascensions))).toBeNull();
});

it.each([15, 30])('never fills the team in ten hours after stopping at minute %d', (minute) => {
	const player = { ...PLAYERS.typical, stopsAiming: minute };
	const report = play(content, player, { minutes: 600, seed: 'balance' });
	expect(report.teamCompletedAt).toBeNull();
});
