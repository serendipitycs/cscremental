import type { GameEvent } from '@cscremental/sim';

/** Something that Tours brought. A finished contract leaves the list, so only this still tells. */
export type TourNewsEntry = Extract<
	GameEvent,
	{ type: 'contractFinished' | 'tourReward' | 'freeCase' | 'tourItemChosen' }
>;

const NONE: readonly TourNewsEntry[] = [];

/**
 * What happened since the player last looked, because contracts mostly finish on other screens. Only
 * kept in memory, so closing the game forgets it. Nothing is lost by that, as rewards arrive at once.
 */
export class TourNews {
	readonly #listeners = new Set<() => void>();
	#entries = NONE;

	readonly get = (): readonly TourNewsEntry[] => this.#entries;

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	record(event: GameEvent): void {
		if (isNews(event)) this.#set([...this.#entries, event]);
	}

	readonly clear = (): void => this.#set(NONE);

	#set(entries: readonly TourNewsEntry[]): void {
		this.#entries = entries;
		for (const listener of this.#listeners) listener();
	}
}

function isNews(event: GameEvent): event is TourNewsEntry {
	if (event.type === 'freeCase') return event.reason === 'tour';
	// `freeCase` follows a reward of cases, and names the case that was really given.
	if (event.type === 'tourReward') return event.reward.kind !== 'cases';
	return event.type === 'contractFinished' || event.type === 'tourItemChosen';
}

export const tourNews = new TourNews();
