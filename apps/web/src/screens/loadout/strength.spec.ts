import {
	copyPower,
	copyPowerInSeat,
	FAVOURITE_BONUS,
	SLOTS,
	type GameState,
	type OwnedCopy,
} from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { choicePower, heldBack } from './strength.ts';

const { lateGame, newTeam } = samples;
const copyOf = (itemId: string): OwnedCopy => ({
	id: 1,
	itemId,
	stars: 2,
	wear: 0.1,
	origin: { kind: 'spares' },
	locked: false,
});
const favourite = lateGame.run.recruits.entry!.favouriteSlot;
const other = SLOTS.find((slot) => slot !== favourite)!;
const playerIn: GameState = {
	...newTeam,
	run: { ...newTeam.run, player: { seat: 'entry', isIn: true } },
};

describe('heldBack', () => {
	it('holds back items that are too rare for the recruit’s rank', () => {
		expect(heldBack(lateGame, content, 'entry', copyOf(`red-${other}`))).toBeNull();
		const gold = copyOf(`gold-${other}`);
		expect(heldBack(lateGame, content, 'entry', gold)).toMatchObject({
			worksAs: 'red',
			until: { id: 'legend' },
			powerThen: copyPower(gold, content),
		});
	});

	it('counts the favourite slot at the later rank too', () => {
		const gold = copyOf(`gold-${favourite}`);
		expect(heldBack(lateGame, content, 'entry', gold)?.powerThen).toBeCloseTo(
			copyPower(gold, content) * (1 + FAVOURITE_BONUS),
		);
	});

	it('gives a player without a recruit the rank of a new one', () => {
		expect(heldBack(playerIn, content, 'entry', copyOf('gold-blade'))?.worksAs).toBe('blue');
	});

	it('holds nothing back while nobody plays in the seat', () => {
		expect(heldBack(newTeam, content, 'entry', copyOf('gold-blade'))).toBeNull();
	});
});

describe('choicePower', () => {
	const gold = copyOf(`gold-${favourite}`);

	it('is what a copy counts as in the seat', () => {
		expect(choicePower(lateGame, content, 'entry', gold)).toBe(
			copyPowerInSeat(lateGame, content, gold, 'entry'),
		);
	});

	it('is the full strength while nobody plays there', () => {
		expect(copyPowerInSeat(newTeam, content, gold, 'entry')).toBe(1);
		expect(choicePower(newTeam, content, 'entry', gold)).toBe(copyPower(gold, content));
	});
});
