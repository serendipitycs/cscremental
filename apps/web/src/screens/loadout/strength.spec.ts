import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { expect, it } from 'vitest';
import { heldBack, rarityLimit } from './strength.ts';

it('holds back items that are too rare for the recruit’s rank', () => {
	const state = samples.lateGame;
	expect(rarityLimit(state, 'entry')).toBe('red');
	expect(heldBack(state, content, 'entry', 'red')).toBeNull();
	expect(heldBack(state, content, 'entry', 'gold')).toMatchObject({
		worksAs: 'red',
		until: { id: 'legend' },
	});
});

it('holds nothing back while nobody is signed', () => {
	const state = samples.newTeam;
	expect(rarityLimit(state, 'entry')).toBeUndefined();
	expect(heldBack(state, content, 'entry', 'gold')).toBeNull();
});
