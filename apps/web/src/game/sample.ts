import { MemoryStorage } from '@cscremental/save';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { GameSession } from './session.ts';

/** Opens a sample state for building screens. It never reads or changes the player's save. */
export async function openSample(name: string, now: () => number): Promise<GameSession> {
	const sample = new Map(Object.entries(samples)).get(name);
	if (!sample) {
		throw new Error(`Unknown sample "${name}". Use one of: ${Object.keys(samples).join(', ')}`);
	}
	return GameSession.open({
		content: sampleContent,
		storage: new MemoryStorage(),
		now,
		createSeed: () => 'sample',
		startFrom: sample,
	});
}
