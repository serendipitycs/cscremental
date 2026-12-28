import { describe, expect, it } from 'vitest';
import { copiesOfItems } from './count.ts';

describe('copiesOfItems', () => {
	it('uses the singular for one copy and one item', () => {
		expect(copiesOfItems(1, 1)).toBe('1 copy of 1 item');
	});

	it('keeps each count in its own number', () => {
		expect(copiesOfItems(1, 2)).toBe('1 copy of 2 items');
		expect(copiesOfItems(2, 1)).toBe('2 copies of 1 item');
		expect(copiesOfItems(0, 0)).toBe('0 copies of 0 items');
		expect(copiesOfItems(7, 4)).toBe('7 copies of 4 items');
		expect(copiesOfItems(3000, 25)).toBe('3,000 copies of 25 items');
	});
});
