import { describe, expect, it } from 'vitest';
import { content } from './content.fixture.ts';
import { createGameState, type GameState } from './state.ts';
import { computeStats } from './stats.ts';

describe('computeStats', () => {
	it('combines upgrades and tree nodes, and ignores unknown ids', () => {
		const base = createGameState('seed');
		const state: GameState = {
			run: { ...base.run, upgradeLevels: { manual: 2, ghost: 5 } },
			permanent: { ...base.permanent, treeLevels: { root: 1, ghost: 1 } },
		};
		expect(computeStats(state, content).manualIncome.toNumber()).toBe((1 + 2) * 2);
	});
});
