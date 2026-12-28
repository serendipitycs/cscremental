import { loadContent } from '@cscremental/content/node';
import { expect, it } from 'vitest';
import { averageAimingShare, play } from './play.ts';
import { PLAYERS } from './players.ts';
import { describeMiss, TARGETS } from './targets.ts';

const content = loadContent();
const seeds = Array.from({ length: 20 }, (_, index) => `long-${index}`);

it.each(seeds)('keeps the pace whoever is recruited, with seed %s', (seed) => {
	const options = { minutes: 240, seed };
	const typical = play(content, PLAYERS.typical, options);
	expect(describeMiss(TARGETS.typicalSubOut, typical.teamCompletedAt)).toBeNull();
	expect(describeMiss(TARGETS.typicalAscension, typical.ascendedAt)).toBeNull();
	expect(describeMiss(TARGETS.aimingShare, averageAimingShare(typical, 28, 32))).toBeNull();

	const idle = play(content, PLAYERS.idle, options);
	expect(describeMiss(TARGETS.idleAscension, idle.ascendedAt)).toBeNull();
});

it.each([15, 30])('never fills the team in ten hours after stopping at minute %d', (minute) => {
	const player = { ...PLAYERS.typical, stopsAiming: minute };
	const report = play(content, player, { minutes: 600, seed: 'balance' });
	expect(report.teamCompletedAt).toBeNull();
});
