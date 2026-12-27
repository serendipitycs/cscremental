import { deserializeGame, serializeGame } from '@cscremental/save';
import { samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { openSample } from './sample.ts';

describe('openSample', () => {
	it('starts in the sample, including what is never saved', async () => {
		const session = await openSample('aiming', () => 1000);
		expect(session.getSnapshot()).toMatchObject({ state: samples.aiming, saveError: null });
	});

	it('names the samples when there is no such one', async () => {
		await expect(openSample('constructor', () => 1000)).rejects.toThrow('lateGame');
	});
});

it.each(Object.entries(samples))('sample %s is a state that a save can hold', (_, sample) => {
	const { run, permanent } = deserializeGame(serializeGame(sample, 1000)).state;
	expect({ run, permanent }).toEqual({ run: sample.run, permanent: sample.permanent });
});
