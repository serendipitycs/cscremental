import { describe, expect, it } from 'vitest';
import { aimFrom, laneOfKey, pointOf } from './aim.ts';

const box = { left: 100, top: 50, width: 320, height: 200 };

describe('aimFrom', () => {
	it('scales a place on the page to range units', () => {
		expect(aimFrom(box, 260, 150, 'mouse')).toEqual({ x: 80, y: 50 });
	});

	it('is null outside the range, so a drag that leaves it stops firing', () => {
		expect(aimFrom(box, 99, 150, 'touch')).toBeNull();
		expect(aimFrom(box, 260, 251, 'touch')).toBeNull();
	});

	it('gives the lane when aiming by lane', () => {
		expect(aimFrom(box, 100, 150, 'lanes')).toEqual({ lane: 0 });
		expect(aimFrom(box, 419, 150, 'lanes')).toEqual({ lane: 4 });
	});
});

it('draws a shot at a lane in the middle of it', () => {
	expect(pointOf({ lane: 0 })).toEqual({ x: 16, y: 50 });
	expect(pointOf({ x: 3, y: 4 })).toEqual({ x: 3, y: 4 });
});

it('reads lanes from the number row and the number pad', () => {
	expect(['Digit1', 'Numpad5', 'Digit6', 'Digit0', 'KeyA'].map(laneOfKey)).toEqual([
		0,
		4,
		null,
		null,
		null,
	]);
});
