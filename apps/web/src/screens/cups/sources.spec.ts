import { num, sourceIncome, teamIncome, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { sourceOffer } from './sources.ts';

const rich = (state: GameState): GameState => ({
	...state,
	run: { ...state.run, money: num('1e200') },
});

describe('sourceOffer', () => {
	it('is null while no circuit source is for sale', () => {
		expect(sourceOffer(samples.fullTeam, content, 1, '1')).toBeNull();
	});

	it('offers the Championship source once that cup is won', () => {
		const offer = sourceOffer(rich(samples.readyToAscend), content, 1, '1');
		expect(offer?.levels).toBe(1);
		expect(offer?.price.gt(0)).toBe(true);
		expect(offer?.gain.gt(0)).toBe(true);
	});

	it('counts the gain of every level that max would buy', () => {
		const state = rich(samples.lateGame);
		const offer = sourceOffer(state, content, 73, 'max');
		expect(offer?.levels).toBeGreaterThan(1);
		const sourceLevels = {
			...state.run.sourceLevels,
			73: (state.run.sourceLevels['73'] ?? 0) + offer!.levels,
		};
		const after = teamIncome({ ...state, run: { ...state.run, sourceLevels } }, content);
		expect(offer?.gain.toString()).toBe(after.sub(teamIncome(state, content)).toString());
		expect(sourceIncome({ ...state, run: { ...state.run, sourceLevels } }, content).gt(0)).toBe(
			true,
		);
	});
});
