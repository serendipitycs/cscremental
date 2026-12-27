import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { simulate } from './simulate.ts';

const upgrade = (id: string, baseCost: string) => ({
	id,
	name: id,
	description: 'Test',
	baseCost,
	costGrowth: 1,
	maxLevel: 1,
	effects: [{ stat: 'passiveIncome', op: 'add', value: '1' }],
});

const content = buildContent({
	'upgrades/early.json': upgrade('early', '10'),
	'upgrades/never.json': upgrade('never', '1e9'),
});

describe('simulate', () => {
	const options = { seconds: 60, actionsPerSecond: 1, seed: 'test' };
	const report = simulate(content, options);

	it('reports when each upgrade was first bought', () => {
		expect(report.upgrades).toEqual([
			{ id: 'early', level: 1, firstBoughtAt: 10 },
			{ id: 'never', level: 0, firstBoughtAt: null },
		]);
	});

	it('counts the unfinished wait at the end', () => {
		expect(report.longestWait).toEqual({ from: 10, to: 60 });
	});

	it('ends on the requested time and repeats exactly', () => {
		expect(report.checkpoints.map(({ second }) => second)).toEqual([30, 60]);
		expect(simulate(content, options)).toEqual(report);
	});
});
