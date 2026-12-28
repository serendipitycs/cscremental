import { describe, expect, it } from 'vitest';
import { playSeeds } from './long-game.fixture.ts';
import { compareSpeed } from './study-report.ts';
import { ACTIVE_LIMIT } from './targets.ts';

describe('perfect aim against idling, with the same tree', () => {
	const toCircuit85 = { until: { circuit: 85 }, hours: 100 } as const;
	const active = playSeeds('fullFocus', 8, toCircuit85);
	const idle = playSeeds('idleAllNodes', 8, toCircuit85);
	const speed = compareSpeed(active, idle, { from: 60, to: 85 });

	it('pays off, but never too much', () => {
		expect(speed?.ratio).toBeGreaterThan(1);
		expect(speed?.ratio).toBeLessThanOrEqual(ACTIVE_LIMIT);
	});
});
