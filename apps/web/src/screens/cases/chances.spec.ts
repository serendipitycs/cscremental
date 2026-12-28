import { loadContent } from '@cscremental/content/node';
import { createGameState, dropChances } from '@cscremental/sim';
import { expect, it } from 'vitest';
import { formatChance, rarityChances } from './chances.ts';

it('shows the odds of the first case as the design lists them', () => {
	const content = loadContent();
	const drops = dropChances(createGameState('seed'), content, content.cases.get('warmup-case')!);
	expect(Object.values(rarityChances(drops, content)).map(formatChance)).toEqual([
		'75%',
		'19%',
		'4.7%',
		'1.1%',
		'0.2%',
	]);
});

it('never rounds a possible drop to 0%', () => {
	expect(formatChance(0.0004)).toBe('0.04%');
	expect(formatChance(0.00000123)).toBe('0.00012%');
	expect(formatChance(1)).toBe('100%');
});
