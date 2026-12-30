import { num, type GameEvent } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { impactOf, latestFocusGain } from './impacts.ts';

const { targets } = samples.targetTypes.session.range;
type Hit = Extract<GameEvent, { type: 'targetHit' }>;
const hit = (targetId: number, zone: Hit['zone'], change: Partial<Hit> = {}): Hit => ({
	type: 'targetHit',
	targetId,
	zone,
	completes: null,
	pay: num(2),
	streak: 1,
	focusGain: 0.05,
	focus: 0.4,
	...change,
});

describe('impactOf', () => {
	it('shows a hit where the player aimed', () => {
		const aim = { x: 141, y: 31 };
		expect(impactOf(hit(5, 'body'), targets, aim)).toMatchObject({ at: aim, falls: true });
	});

	it('shows it on the target when the aim was a lane or somewhere else', () => {
		const head = { x: 140, y: 20 };
		expect(impactOf(hit(5, 'head'), targets, { lane: 4 })).toMatchObject({ at: head });
		expect(impactOf(hit(5, 'head'), targets, { x: 5, y: 5 })).toMatchObject({ at: head });
		expect(impactOf(hit(5, 'head'), targets, null)).toMatchObject({ at: head });
	});

	it('leaves a target standing that takes more hits', () => {
		expect(impactOf(hit(1, 'body'), targets, null)).toMatchObject({ falls: false });
	});

	it('keeps both the pay and the Focus of a hit', () => {
		const reward = (change: Partial<Hit>) => impactOf(hit(5, 'body', change), targets, null);
		expect(reward({})).toMatchObject({ reward: { pay: num(2), focusGain: 0.05 } });
		expect(reward({ pay: num(0) })).toMatchObject({ reward: { pay: num(0), focusGain: 0.05 } });
		expect(reward({ pay: num(0), focus: 1 })).toMatchObject({
			reward: { pay: num(0), focus: 1 },
		});
	});

	it('ignores targets that were never on screen, and other events', () => {
		expect(impactOf(hit(99, 'body'), targets, null)).toBeNull();
		expect(impactOf({ type: 'firstTeamCompleted' }, targets, null)).toBeNull();
	});
});

describe('a hit that finishes something', () => {
	it('makes a plate fall, and shows its last hit as a headshot', () => {
		const last = impactOf(hit(1, 'body', { completes: 'plate' }), targets, null);
		expect(last).toMatchObject({ falls: true, zone: 'head', isPair: false });
	});

	it('names the pair and shows it as a headshot', () => {
		expect(impactOf(hit(2, 'body'), targets, null)).toMatchObject({ zone: 'body', isPair: false });
		const second = impactOf(hit(3, 'body', { completes: 'pair' }), targets, null);
		expect(second).toMatchObject({ falls: true, zone: 'head', isPair: true });
	});
});

describe('latestFocusGain', () => {
	const shown = (id: number, change: Partial<Hit>) => ({
		...impactOf(hit(5, 'body', change), targets, null)!,
		id,
	});
	const miss = { kind: 'miss', at: { x: 0, y: 0 }, id: 9 } as const;

	it('keeps only the last gain, also after a miss', () => {
		const gains = [shown(1, { focusGain: 0.05 }), shown(2, { focusGain: 0.025 }), miss];
		expect(latestFocusGain(gains)).toEqual({ id: 2, gain: 0.025 });
	});

	it('still answers a hit on a full bar', () => {
		const full = shown(3, { focusGain: 0, focus: 1 });
		expect(latestFocusGain([full])).toEqual({ id: 3, gain: 0 });
	});

	it('has nothing without a hit', () => {
		expect(latestFocusGain([])).toBeNull();
		expect(latestFocusGain([miss])).toBeNull();
	});
});
