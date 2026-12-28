import { loadContent } from '@cscremental/content/node';
import { expect, it } from 'vitest';
import { averageAimingShare, play } from './play.ts';
import { PLAYERS } from './players.ts';
import { describeMiss, TARGETS } from './targets.ts';

const content = loadContent();
const seeds = Array.from({ length: 20 }, (_, index) => `long-${index}`);

it('keeps the pace of a typical player whoever is recruited', () => {
	const reports = seeds.map((seed) => play(content, PLAYERS.typical, { minutes: 240, seed }));
	for (const { teamCompletedAt, ascendedAt } of reports) {
		expect(describeMiss(TARGETS.typicalSubOut, teamCompletedAt)).toBeNull();
		expect(describeMiss(TARGETS.typicalAscension, ascendedAt)).toBeNull();
	}

	// Traits move this by about a point either way, so only the average says how the game is tuned.
	const shares = reports.map((report) => averageAimingShare(report, 28, 32)!);
	const average = shares.reduce((sum, share) => sum + share, 0) / shares.length;
	expect(describeMiss(TARGETS.aimingShare, average)).toBeNull();
});

it('keeps the pace of an idle player whoever is recruited', () => {
	for (const seed of seeds) {
		const { ascendedAt } = play(content, PLAYERS.idle, { minutes: 240, seed });
		expect(describeMiss(TARGETS.idleAscension, ascendedAt)).toBeNull();
	}
});

it.each([15, 30])('never fills the team in ten hours after stopping at minute %d', (minute) => {
	const player = { ...PLAYERS.typical, stopsAiming: minute };
	const report = play(content, player, { minutes: 600, seed: 'balance' });
	expect(report.teamCompletedAt).toBeNull();
});
