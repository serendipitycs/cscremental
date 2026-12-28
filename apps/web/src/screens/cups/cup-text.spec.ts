import { formatMultiplier, notations } from '@cscremental/format';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { cupRewards } from './cup-text.ts';

const multiplier = (value: Parameters<typeof formatMultiplier>[0]) =>
	formatMultiplier(value, notations.standard);

describe('cupRewards', () => {
	it('still names the first-run cup rewards', () => {
		expect(cupRewards(samples.readyToAscend, content, 'championship', multiplier, 1)).toContain(
			'Lets you ascend',
		);
		expect(cupRewards(samples.twoRecruits, content, 'duo-cup', multiplier, 1)).toEqual(
			expect.arrayContaining(['×1.5 team income', 'Free box']),
		);
	});

	it('shows what a circuit cup after the Championship brings', () => {
		const rewards = cupRewards(samples.readyToAscend, content, null, multiplier, 2);
		expect(rewards).toEqual(
			expect.arrayContaining(['×1.5 team income', 'Opens the Circuit 2 source']),
		);
		expect(rewards.some((reward) => reward.startsWith('Free '))).toBe(true);
	});
});
