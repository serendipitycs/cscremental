import { TICKS_PER_SECOND } from '@cscremental/sim';
import type { GameSession } from './session.ts';

const TICK_MILLISECONDS = 1000 / TICKS_PER_SECOND;

/**
 * Plays faster than real time, for testing. It only repeats the calls that the clock makes in normal
 * play, so the game runs the same steps in the same order and the session needs no fast mode.
 */
export class FastForward {
	readonly #session: GameSession;
	#speed = 1;

	constructor(session: GameSession) {
		this.#session = session;
	}

	/** Takes whole numbers only, because it repeats steps rather than stretching them. */
	setSpeed(speed: number): void {
		if (!Number.isSafeInteger(speed) || speed < 1) throw new RangeError(`Invalid speed: ${speed}`);
		this.#speed = speed;
	}

	/** Stands in for the session's `passTime` while the clock runs. */
	readonly passTime = (milliseconds: number): void => {
		for (let step = 0; step < this.#speed; step++) this.#session.passTime(milliseconds);
	};

	/** Plays the given time at once. One tick per call also stays under the session's catch-up limit. */
	skip(seconds: number): void {
		const ticks = seconds * TICKS_PER_SECOND;
		for (let tick = 0; tick < ticks; tick++) this.#session.passTime(TICK_MILLISECONDS);
	}
}
