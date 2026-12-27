import { describe, expect, it } from 'vitest';
import { content } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import { bodyHitPay, hasAimUnlock, openTargetTypes } from './index.ts';

const openTypes = (treeLevels: Record<string, number>) => {
	const { start } = samples;
	const state = { ...start, permanent: { ...start.permanent, treeLevels } };
	return openTargetTypes(state, content).map(({ id }) => id);
};

describe('openTargetTypes', () => {
	it('has only the standard target until the tree unlocks others', () => {
		expect(openTypes({})).toEqual(['standard']);
		expect(openTypes({ plates: 1, runners: 1 })).toEqual(['plate', 'runner', 'standard']);
	});
});

it('unlocks holding to fire with its aim upgrade', () => {
	expect(hasAimUnlock(samples.start, content, 'holdToFire')).toBe(false);
	expect(hasAimUnlock(samples.aiming, content, 'holdToFire')).toBe(true);
});

it('does not raise the pay per hit with cups', () => {
	const { fullTeam } = samples;
	const withoutCups = { ...fullTeam, run: { ...fullTeam.run, cupsWon: 0 } };
	expect(bodyHitPay(fullTeam, content)).toEqual(bodyHitPay(withoutCups, content));
});
