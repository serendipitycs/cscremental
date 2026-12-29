import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import { SEATS, type GameState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';

const { lateGame } = samples;
const levelsOf = ({ run }: GameState) => SEATS.map((seat) => run.recruits[seat]!.trainingLevel);

describe('training without the player', () => {
	it('does not train recruits by itself, even late in the game', () => {
		const { state } = advance(lateGame, content, 60 * TICKS_PER_SECOND);
		expect(levelsOf(state)).toEqual(levelsOf(lateGame));
	});

	it('does not train recruits for time away', () => {
		const result = applyCommand(lateGame, content, {
			type: 'returnFromAway',
			seconds: 90,
			today: '2026-12-28',
		});
		if (!result.ok) throw new Error(result.reason);
		expect(levelsOf(result.state)).toEqual(levelsOf(lateGame));
	});
});
