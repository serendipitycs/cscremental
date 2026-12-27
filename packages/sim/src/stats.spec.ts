import { describe, expect, it } from 'vitest';
import { content } from './content.fixture.ts';
import { createGameState, type GameState } from './state.ts';
import { computeStats } from './stats.ts';

describe('computeStats', () => {
	it('combines upgrades, loadout and tree nodes, and ignores unknown ids', () => {
		const base = createGameState('seed');
		const state: GameState = {
			run: { ...base.run, upgradeLevels: { manual: 2, ghost: 5 } },
			permanent: { ...base.permanent, loadout: ['common', 'ghost'], treeNodes: ['root', 'ghost'] },
		};
		expect(computeStats(state, content).manualIncome.toNumber()).toBe((1 + 2) * 3 * 2);
	});
});
