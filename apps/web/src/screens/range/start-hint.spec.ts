import { describe, expect, it } from 'vitest';
import { startHint } from './start-hint.ts';

describe('startHint', () => {
	it('tells a new player how to aim', () => {
		expect(startHint('mouse')).toBe('Click the targets. Heads pay double.');
		expect(startHint('touch')).toBe('Tap the targets. Heads pay double.');
		expect(startHint('lanes')).toBe('When a lane lights up, press its number or tap it.');
	});
});
