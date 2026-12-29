import { loadContent } from '@cscremental/content/node';
import { describe, expect, it } from 'vitest';
import { playLongGame } from './long-game.ts';
import { PLAYERS } from './players.ts';

/** The daily test plays much longer, with more players and seeds. */
describe('the first ascensions of an idle player', () => {
	const { runs, firstBought, end } = playLongGame(loadContent(), PLAYERS.idle, {
		seed: 'balance',
		until: { ascensions: 5 },
		hours: 10,
	});

	it('ascends again and again, and gets further each time', () => {
		expect(runs).toHaveLength(5);
		const circuits = runs.map(({ circuit }) => circuit);
		expect(circuits).toEqual(circuits.toSorted((a, b) => a - b));
		expect(circuits.at(-1)).toBeGreaterThan(circuits[0]!);
	});

	it('spends Renown on the cheapest nodes first', () => {
		expect(firstBought.get('automatic-ascending')).toBe(1);
		expect(firstBought.get('gloves-slot')).toBe(1);
		const emblem = firstBought.get('emblem-slot');
		if (emblem !== undefined) expect(emblem).toBeGreaterThan(1);
	});

	it('wears its best items without ever pinning one', () => {
		const equipped = Object.values(end.permanent.loadouts).flatMap((loadout) =>
			Object.values(loadout),
		);
		expect(equipped.some((slot) => slot !== null)).toBe(true);
		expect(equipped.filter((slot) => slot?.pinned)).toEqual([]);
	});
});
