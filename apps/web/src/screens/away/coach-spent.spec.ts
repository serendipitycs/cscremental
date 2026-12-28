import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { coachPurchases, joinList } from './coach-spent.ts';

const fullTeam = samples.fullTeam;

describe('coachPurchases', () => {
	it('lists nothing when the Coach has not spent yet', () => {
		expect(coachPurchases(fullTeam, fullTeam, content)).toEqual([]);
	});

	it('names upgrades, training, sources, cases and a cup fee', () => {
		const after = {
			...fullTeam,
			run: {
				...fullTeam.run,
				upgradeLevels: { ...fullTeam.run.upgradeLevels, 'hit-pay': 41 },
				recruits: {
					...fullTeam.run.recruits,
					entry: { ...fullTeam.run.recruits.entry!, trainingLevel: 82 },
				},
				sourceLevels: { '1': 1 },
				casesBought: fullTeam.run.casesBought + 2,
				activeCup: { elapsedTicks: 0 },
			},
		};
		expect(coachPurchases(fullTeam, after, content)).toEqual([
			'hit-pay',
			expect.stringMatching(/^training for /),
			'Circuit 1 source',
			'2 cases',
			expect.stringMatching(/^the .+ fee$/),
		]);
	});
});

describe('joinList', () => {
	it('joins with commas and and', () => {
		expect(joinList(['Steady Grip'])).toBe('Steady Grip');
		expect(joinList(['Steady Grip', 'training'])).toBe('Steady Grip and training');
		expect(joinList(['a', 'b', 'c'])).toBe('a, b and c');
	});
});
