import { MemoryStorage } from '@cscremental/save';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { tourContent, tourSamples } from '@cscremental/sim/tour-samples';
import { GameSession } from './session.ts';

/** Opens a sample state for building screens. It never reads or changes the player's save. */
export async function openSample(name: string, now: () => number): Promise<GameSession> {
	const tourSample = new Map(Object.entries(tourSamples)).get(name);
	const sample = tourSample ?? new Map(Object.entries(samples)).get(name);
	if (!sample) {
		const names = Object.keys({ ...samples, ...tourSamples });
		throw new Error(`Unknown sample "${name}". Use one of: ${names.join(', ')}`);
	}
	return GameSession.open({
		content: tourSample ? tourContent : sampleContent,
		storage: new MemoryStorage(),
		now,
		createSeed: () => 'sample',
		startFrom: sample,
	});
}
