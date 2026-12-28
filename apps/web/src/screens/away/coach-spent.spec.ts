import { advance, applyCommand, num, TICKS_PER_SECOND } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { coachPurchases, joinList } from './coach-spent.ts';

const { fullTeam, lateGame } = samples;
const pay = num('1e8');

describe('coachPurchases', () => {
	it('lists nothing when the Coach has not spent yet', () => {
		expect(coachPurchases(fullTeam, fullTeam, content, pay)).toEqual([]);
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
		expect(coachPurchases(fullTeam, after, content, pay)).toEqual([
			'hit-pay',
			expect.stringMatching(/^training for /),
			'Circuit 1 source',
			'2 cases',
			expect.stringMatching(/^the .+ fee$/),
		]);
	});

	it('leaves out training that cost almost nothing', () => {
		const back = applyCommand(lateGame, content, {
			type: 'returnFromAway',
			seconds: 60,
			today: '2026-12-28',
		});
		if (!back.ok) throw new Error(back.reason);
		const since = back.state;
		const paid = back.events.find((event) => event.type === 'awayIncomePaid')!;
		const later = advance(since, content, 20 * TICKS_PER_SECOND).state;
		const levels = ({ run }: typeof since) => run.recruits.entry!.trainingLevel;
		expect(levels(later)).toBeGreaterThan(levels(since));

		const bought = coachPurchases(since, later, content, paid.money);
		expect(bought).toContainEqual(expect.stringMatching(/^Circuit \d+ source/));
		expect(bought).not.toContainEqual(expect.stringMatching(/^training/));
	});
});

describe('joinList', () => {
	it('joins with commas and and', () => {
		expect(joinList(['Steady Grip'])).toBe('Steady Grip');
		expect(joinList(['Steady Grip', 'training'])).toBe('Steady Grip and training');
		expect(joinList(['a', 'b', 'c'])).toBe('a, b and c');
	});
});
