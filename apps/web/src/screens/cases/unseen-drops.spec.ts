import type { GameEvent, OwnedCopy } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { UnseenDrops } from './unseen-drops.ts';

const copy = (id: number): OwnedCopy => ({
	id,
	itemId: 'gold-blade',
	stars: 1,
	wear: 0.5,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
});
const opened = (...ids: number[]): GameEvent => ({
	type: 'casesOpened',
	caseId: 'box',
	copies: ids.map(copy),
});
const upgraded = (id: number): GameEvent => ({ type: 'copyUpgraded', copy: copy(id) });
const idsOf = (unseen: UnseenDrops) => unseen.get().copies.map(({ id }) => id);

describe('UnseenDrops', () => {
	it('collects openings and the upgrades they cause', () => {
		const unseen = new UnseenDrops();
		unseen.record(upgraded(1));
		unseen.record(opened(5, 6));
		unseen.record(upgraded(2));
		unseen.record(opened(7));
		expect(idsOf(unseen)).toEqual([5, 6, 7]);
		expect(unseen.get().upgradedIds).toEqual([2]);
	});

	it('keeps what arrived after the player looked', () => {
		const unseen = new UnseenDrops();
		unseen.record(opened(5, 6));
		const seen = unseen.get();
		unseen.record(opened(7));
		unseen.dismiss(seen);
		expect(idsOf(unseen)).toEqual([7]);
	});

	it('leaves out what the player opens, and keeps the rest', () => {
		const unseen = new UnseenDrops();
		unseen.record(opened(5));
		const result = unseen.ignoreDuring(() => {
			unseen.record(opened(6));
			return 'result';
		});
		expect(result).toBe('result');
		expect(idsOf(unseen)).toEqual([5]);
	});

	it('forgets the drops of another save', () => {
		const unseen = new UnseenDrops();
		unseen.record(opened(50, 51));
		unseen.record(opened(1));
		expect(idsOf(unseen)).toEqual([1]);
	});
});
