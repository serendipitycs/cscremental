import { expect, it } from 'vitest';
import { content } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import { openSlots } from './index.ts';

it('opens the other slots with the tree', () => {
	expect(openSlots(samples.start, content)).toEqual(['sidearm', 'primary']);
	expect(openSlots(samples.lateGame, content)).toEqual(['sidearm', 'primary', 'gloves', 'blade']);
});
