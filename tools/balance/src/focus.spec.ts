import { loadContent } from '@cscremental/content/node';
import { applyCommand } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { play } from './play.ts';
import { PLAYERS, type PlayerName } from './players.ts';

/** The average Focus bar over minutes 6 to 25, when every player can hold to fire or click faster. */
function averageFocus(name: PlayerName): number {
	const { samples } = play(loadContent(), PLAYERS[name], { minutes: 25, seed: 'focus' });
	const later = samples.filter(({ minute }) => minute > 5);
	return later.reduce((sum, { focus }) => sum + focus, 0) / later.length;
}

/** The test starts to run by itself once the aim range has its rules. */
const reload = applyCommand(samples.aiming, loadContent(), { type: 'reload' });
const isRangeMissing = !reload.ok && reload.reason === 'not-built';

describe.skipIf(isRangeMissing)('the Focus bar of each player', () => {
	it('settles at the levels that the pacing model expects', () => {
		expect(Math.abs(averageFocus('beginner') - 0.5)).toBeLessThan(0.05);
		expect(Math.abs(averageFocus('typical') - 0.8)).toBeLessThan(0.05);
		expect(averageFocus('expert')).toBeGreaterThan(0.95);
	});
});
