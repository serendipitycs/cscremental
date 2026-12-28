import type { CosmeticKind } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content as plainContent } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState } from '../state.ts';
import { lookInUse, ownedCosmetics } from './index.ts';
import { tourSamples } from './samples.fixture.ts';
import { tourContent } from './tours.fixture.ts';

/** Tiers 1 to 10 are reached, which gave `harbor-look-1`, `-3`, `-7` and `-9`. */
const some = tourSamples.tourItemChoice;
const all = tourSamples.tourFinished;

const choose = (kind: CosmeticKind, cosmeticId: string | null): Command => ({
	type: 'chooseLook',
	kind,
	cosmeticId,
});
function apply(state: GameState, command: Command) {
	const result = applyCommand(state, tourContent, command);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}
function refusal(state: GameState, command: Command) {
	const result = applyCommand(state, tourContent, command);
	return result.ok ? null : result.reason;
}
const idsOf = (state: GameState) => ownedCosmetics(state, tourContent).map(({ id }) => id);

describe('owned cosmetics', () => {
	it('come from the tiers reached, with the whole set of a signature look', () => {
		expect(idsOf(some)).toEqual([1, 3, 7, 9].map((tier) => `harbor-look-${tier}`));
		expect(idsOf(all)).toHaveLength(14 + 4);
		expect(idsOf(all)).toContain('harbor-signature-targetlook');
	});

	it('can be listed for one kind', () => {
		const frames = ownedCosmetics(all, tourContent, 'badgeFrame').map(({ id }) => id);
		expect(frames).toEqual([
			...[1, 9, 17, 25].map((tier) => `harbor-look-${tier}`),
			'harbor-signature-badgeframe',
		]);
		expect(ownedCosmetics(some, tourContent, 'targetLook')).toEqual([]);
	});

	it('stay after the season, and are none without Tours or content', () => {
		expect(idsOf(tourSamples.tourOffSeason).length).toBeGreaterThan(0);
		expect(idsOf(samples.lateGame)).toEqual([]);
		expect(ownedCosmetics(all, plainContent)).toEqual([]);
	});
});

describe('chooseLook', () => {
	it('uses one cosmetic of each kind, and null goes back to the normal look', () => {
		const frame = apply(some, choose('badgeFrame', 'harbor-look-1'));
		const both = apply(frame, choose('hitEffect', 'harbor-look-7'));
		expect(lookInUse(both, tourContent, 'badgeFrame')?.id).toBe('harbor-look-1');
		expect(lookInUse(both, tourContent, 'hitEffect')?.id).toBe('harbor-look-7');
		expect(lookInUse(both, tourContent, 'targetLook')).toBeNull();
		const changed = apply(both, choose('badgeFrame', 'harbor-look-9'));
		expect(lookInUse(changed, tourContent, 'badgeFrame')?.id).toBe('harbor-look-9');
		const normal = apply(changed, choose('badgeFrame', null));
		expect(normal.permanent.tours!.looks).toEqual({ hitEffect: 'harbor-look-7' });
	});

	it('only accepts cosmetics that the player owns, for their own kind', () => {
		expect(refusal(some, choose('badgeFrame', 'harbor-look-17'))).toBe('locked');
		expect(refusal(all, choose('badgeFrame', 'harbor-look-17'))).toBeNull();
		expect(refusal(all, choose('badgeFrame', 'summit-look-1'))).toBe('locked');
		expect(refusal(some, choose('hitEffect', 'harbor-look-1'))).toBe('unavailable');
		expect(refusal(some, choose('badgeFrame', 'ghost'))).toBe('unknown-id');
		expect(refusal(samples.lateGame, choose('badgeFrame', null))).toBe('locked');
	});

	it('shows the normal look when content no longer has the cosmetic', () => {
		expect(lookInUse(all, tourContent, 'badgeFrame')).not.toBeNull();
		expect(lookInUse(all, plainContent, 'badgeFrame')).toBeNull();
	});
});
