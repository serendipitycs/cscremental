import { RARITIES as contentRarities, ROLES, SLOTS as contentSlots } from '@cscremental/content';
import { expect, it } from 'vitest';
import { RARITIES, SEATS, SLOTS } from './state.ts';

it('has the same seats, slots and rarities as content, in the same order', () => {
	expect(SEATS).toEqual(ROLES);
	expect(SLOTS).toEqual(contentSlots);
	expect(RARITIES).toEqual(contentRarities);
});
