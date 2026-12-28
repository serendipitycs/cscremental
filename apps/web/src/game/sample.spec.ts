import { deserializeGame, serializeGame } from '@cscremental/save';
import { samples } from '@cscremental/sim/samples';
import { tourContent, tourSamples } from '@cscremental/sim/tour-samples';
import type { GameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { openSample } from './sample.ts';

describe('openSample', () => {
	it('starts in the sample, including what is never saved', async () => {
		const session = await openSample('aiming', () => 1000);
		expect(session.getSnapshot()).toMatchObject({ state: samples.aiming, saveError: null });
	});

	it('opens moments of Tours with content that has seasons', async () => {
		const session = await openSample('tourOffSeason', () => 1000);
		expect(session.getSnapshot().state).toBe(tourSamples.tourOffSeason);
		expect(session.content).toBe(tourContent);
	});

	it('names the samples when there is no such one', async () => {
		await expect(openSample('constructor', () => 1000)).rejects.toThrow('lateGame');
	});
});

const all = Object.entries<GameState>({ ...samples, ...tourSamples });

it.each(all)('sample %s is a state that a save can hold', (_, sample) => {
	const { run, permanent } = deserializeGame(serializeGame(sample, 1000)).state;
	expect({ run, permanent }).toEqual({ run: sample.run, permanent: sample.permanent });
});
