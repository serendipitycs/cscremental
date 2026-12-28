import type { Content } from '@cscremental/content';
import {
	incomePerSecond,
	num,
	TICKS_PER_SECOND,
	type GameEvent,
	type GameState,
	type Num,
} from '@cscremental/sim';

/** Long enough that single headshots, misses and reloads hardly move the average pay. */
const WINDOW_TICKS = 60 * TICKS_PER_SECOND;
/** The averages only change this often, so that a time based on them can be read. */
const SAMPLE_TICKS = 5 * TICKS_PER_SECOND;
/** Covers a full magazine and its reload. The average before the first reload is too high. */
const WARM_UP_TICKS = 10 * TICKS_PER_SECOND;
/**
 * How long the averages stay after the last hit, so that players can still read the time on another
 * screen. A full Focus bar needs about as long to empty.
 */
const KEEP_TICKS = 20 * TICKS_PER_SECOND;

export interface RecentShooting {
	/** What hits paid per second, without what the Focus bar added. */
	readonly hitPay: Num;
	/** The Focus bar, from 0 to 1, without the ups and downs of single shots. */
	readonly focus: number;
}

interface Playing {
	readonly state: GameState;
	readonly recentShooting?: RecentShooting | null;
}

/**
 * Income per second for every "ready in" time, so that they all agree. It follows the player's
 * shooting, but not every single shot.
 */
export function expectedIncome({ state, recentShooting }: Playing, content: Content): Num {
	const { session } = state;
	const range = { ...session.range, focus: recentShooting?.focus ?? session.range.focus };
	const { team, focus } = incomePerSecond({ ...state, session: { ...session, range } }, content);
	return team.add(focus).add(recentShooting?.hitPay ?? 0);
}

interface Sample {
	readonly tick: number;
	/** What hits have paid since the first sample. */
	readonly paid: Num;
}

/** Measures `RecentShooting`. The rules never see it, and it is never saved. */
export class ShootingMeter {
	#samples: readonly Sample[] = [];
	#paid = num(0);
	/** The Focus bar added up over every tick since the last sample. */
	#focusTicks = 0;
	#lastHit = 0;
	#recent: RecentShooting | null = null;

	/** Null while nobody shoots, and during the first seconds of shooting. */
	get recent(): RecentShooting | null {
		return this.#recent;
	}

	clear(): void {
		this.#samples = [];
		this.#paid = num(0);
		this.#focusTicks = 0;
		this.#recent = null;
	}

	/** Call this after every step of the game, with the events of that step. */
	record(before: GameState, after: GameState, events: readonly GameEvent[]): void {
		const { tick, player } = after.run;
		if (!player.isIn || events.some(({ type }) => type === 'ascended')) return this.clear();

		const hits = events.filter((event) => event.type === 'targetHit');
		if (hits.length > 0) {
			if (this.#samples.length === 0) {
				this.#samples = [{ tick: before.run.tick, paid: this.#paid }];
			}
			this.#lastHit = tick;
		}
		const last = this.#samples.at(-1);
		if (!last) return;
		if (tick - this.#lastHit >= KEEP_TICKS) return this.clear();

		this.#focusTicks += after.session.range.focus * (tick - before.run.tick);
		for (const { pay } of hits) this.#paid = this.#paid.add(pay);

		// Without a new hit the averages stay. A pause counts once the player shoots again.
		if (tick - last.tick < SAMPLE_TICKS || this.#lastHit <= last.tick) return;
		const samples = [...this.#samples, { tick, paid: this.#paid }];
		const start = samples.findLastIndex((sample) => tick - sample.tick >= WINDOW_TICKS);
		this.#samples = samples.slice(Math.max(start, 0));
		const focus = this.#focusTicks / (tick - last.tick);
		this.#focusTicks = 0;

		const first = this.#samples[0]!;
		if (tick - first.tick < WARM_UP_TICKS) return;
		const seconds = (tick - first.tick) / TICKS_PER_SECOND;
		this.#recent = { hitPay: this.#paid.sub(first.paid).div(seconds), focus };
	}
}
