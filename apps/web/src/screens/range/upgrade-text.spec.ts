import { num, type Num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { gainLine, noGainReason } from './upgrade-text.ts';

const amount = (value: Num) => String(value.toNumber());

describe('gainLine', () => {
	it('shows a change before and after, and only the result once bought out', () => {
		const hitbox = { kind: 'hitbox', now: 0.05, next: 0.1 } as const;
		expect(gainLine(hitbox, false, amount)?.text).toBe('5% → 10% bigger');
		expect(gainLine(hitbox, true, amount)?.text).toBe('10% bigger');
		const bonus = { kind: 'bonus', now: 0.05, next: 0.1 } as const;
		expect(gainLine(bonus, false, amount)?.text).toBe('5% → 10% chance');
		const pay = { kind: 'hit-pay', now: num(2), next: num(3) } as const;
		expect(gainLine(pay, false, amount)?.text).toBe('2 → 3 a hit');
	});

	it('gives a reason in the tip whenever the line promises nothing', () => {
		for (const gain of [
			{ kind: 'focus-covers' },
			{ kind: 'subbed-out' },
			{ kind: 'no-heads' },
			{ kind: 'targets-full', mode: 'touch', max: 3 },
			{ kind: 'targets-full', mode: 'lanes', max: 3 },
		] as const) {
			expect(gainLine(gain, false, amount)?.isGain).toBe(false);
			expect(noGainReason(gain)).not.toBeNull();
		}
		expect(noGainReason({ kind: 'targets', now: 1, next: 2 })).toBeNull();
	});
});
