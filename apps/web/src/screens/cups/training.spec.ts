import { num, teamIncome, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { nextMilestone, savedShare, trainingOffer } from './training.ts';

const { twoRecruits } = samples;
const withMoney = (money: string): GameState => ({
	...twoRecruits,
	run: { ...twoRecruits.run, money: num(money) },
});
const entry = content.seats.get('entry')!;

describe('trainingOffer', () => {
	it('is null for an empty seat', () => {
		expect(trainingOffer(twoRecruits, content, 'leader', '1')).toBeNull();
	});

	it('offers the exact number of levels that was asked for, even when it is too expensive', () => {
		const offer = trainingOffer(withMoney('0'), content, 'entry', '10');
		expect(offer?.levels).toBe(10);
		expect(offer?.price.gt(0)).toBe(true);
	});

	it('offers what the money pays for with max, and one level when it pays for none', () => {
		const rich = withMoney('1e8');
		const offer = trainingOffer(rich, content, 'entry', 'max')!;
		expect(offer.levels).toBeGreaterThan(1);
		expect(offer.price.lte(rich.run.money)).toBe(true);
		expect(trainingOffer(withMoney('0'), content, 'entry', 'max')?.levels).toBe(1);
	});

	it('promises the income that the team really gains, with cups and milestones', () => {
		const recruit = twoRecruits.run.recruits.entry!;
		const recruits = {
			...twoRecruits.run.recruits,
			entry: { ...recruit, trainingLevel: recruit.trainingLevel + 10 },
		};
		const trained = { ...twoRecruits, run: { ...twoRecruits.run, recruits } };
		const gain = teamIncome(trained, content).sub(teamIncome(twoRecruits, content));
		expect(trainingOffer(twoRecruits, content, 'entry', '10')?.gain.toNumber()).toBeCloseTo(
			gain.toNumber(),
		);
	});
});

describe('nextMilestone', () => {
	it.each([
		[1, 10, 0.1],
		[10, 25, 0],
		[40, 50, 0.6],
	])('at level %d is level %d', (level, next, progress) => {
		const milestone = nextMilestone(entry, level);
		expect(milestone?.level).toBe(next);
		expect(milestone?.progress).toBeCloseTo(progress);
	});

	it('is null after the last one', () => {
		expect(nextMilestone(entry, 200)).toBeNull();
	});
});

describe('savedShare', () => {
	it('stays between 0 and 1, also for free and for enormous prices', () => {
		expect(savedShare(num(0), num(0))).toBe(1);
		expect(savedShare(num(5), num(10))).toBe(0.5);
		expect(savedShare(num('1e400'), num('4e400'))).toBeCloseTo(0.25);
		expect(savedShare(num('9e400'), num(1))).toBe(1);
	});
});
