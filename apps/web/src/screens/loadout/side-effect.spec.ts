import { expect, it } from 'vitest';
import { sideEffectText } from './side-effect.ts';

it('writes a side effect as a change', () => {
	expect(sideEffectText({ stat: 'cupFee', op: 'multiply', value: '0.95' })).toBe('−5% cup prices');
	expect(sideEffectText({ stat: 'fireRate', op: 'multiply', value: '1.05' })).toBe('+5% fire rate');
	expect(sideEffectText({ stat: 'awayHours', op: 'add', value: '1' })).toBe(
		'+1 hours of closed-game income',
	);
});
