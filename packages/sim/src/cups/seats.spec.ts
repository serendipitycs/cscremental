import { expect, it } from 'vitest';
import { content } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import { SEATS, type GameState } from '../state.ts';
import { isSeatOpen } from './index.ts';

const openSeats = (state: GameState) => SEATS.filter((seat) => isSeatOpen(state, content, seat));

it('opens seats one by one in the first run, and all at once later', () => {
	expect(openSeats(samples.start)).toEqual([]);
	expect(openSeats(samples.aiming)).toEqual(['entry']);
	expect(openSeats(samples.twoRecruits)).toEqual(['entry', 'support']);
	expect(openSeats(samples.fullTeam)).toEqual(SEATS);
	expect(openSeats(samples.newTeam)).toEqual(SEATS);
});
