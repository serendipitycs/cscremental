import { TICKS_PER_SECOND } from '@cscremental/sim';
import type { GameSession } from './session.ts';

const TICK_MILLISECONDS = 1000 / TICKS_PER_SECOND;
/** Gives about the Focus of a typical player. */
const TICKS_PER_SHOT = 7;

/**
 * Plays faster than real time, for testing. It only repeats the calls that the clock makes in normal
 * play, so the game runs the same steps in the same order and the session needs no fast mode.
 */
export class FastForward {
	readonly #session: GameSession;
	#speed = 1;
	#autoAim = false;

	constructor(session: GameSession) {
		this.#session = session;
	}

	/** Takes whole numbers only, because it repeats steps rather than stretching them. */
	setSpeed(speed: number): void {
		if (!Number.isSafeInteger(speed) || speed < 1) throw new RangeError(`Invalid speed: ${speed}`);
		this.#speed = speed;
	}

	/** Shoots by itself, because most of the first run stands still while nobody does. */
	setAutoAim(on: boolean): void {
		this.#autoAim = on;
	}

	/** Stands in for the session's `passTime` while the clock runs. */
	readonly passTime = (milliseconds: number): void => {
		for (let step = 0; step < this.#speed; step++) this.#pass(milliseconds);
	};

	/** Plays the given time at once. One tick per call also stays under the session's catch-up limit. */
	skip(seconds: number): void {
		const ticks = seconds * TICKS_PER_SECOND;
		for (let tick = 0; tick < ticks; tick++) this.#pass(TICK_MILLISECONDS);
	}

	#pass(milliseconds: number): void {
		this.#session.passTime(milliseconds);
		if (!this.#autoAim) return;
		const { targets, ticksSinceShot, ammo } = this.#session.getSnapshot().state.session.range;
		const [target] = targets;
		if (ammo === 0) this.#session.dispatch({ type: 'reload' });
		else if (target && ticksSinceShot >= TICKS_PER_SHOT) {
			this.#session.dispatch({ type: 'shoot', aim: target.body });
		}
	}
}
