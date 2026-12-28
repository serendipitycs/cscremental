import type { GameEvent } from '@cscremental/sim';
import type { Drops } from './summary.ts';

const NONE: Drops = { copies: [], upgradedIds: [] };

/**
 * Drops from cases that the Coach opened, until the player has seen them. Only kept in memory, so
 * closing the game forgets them. The items themselves are safe in the inventory.
 */
export class UnseenDrops {
	readonly #listeners = new Set<() => void>();
	#drops = NONE;

	readonly get = (): Drops => this.#drops;

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	record(event: GameEvent): void {
		const { copies, upgradedIds } = this.#drops;
		if (event.type === 'casesOpened') {
			// Ids only go up within a game, so a lower one means that another save was loaded.
			const isSameGame = (event.copies[0]?.id ?? Infinity) > (copies.at(-1)?.id ?? 0);
			const before = isSameGame ? this.#drops : NONE;
			this.#set({ ...before, copies: [...before.copies, ...event.copies] });
		} else if (event.type === 'copyUpgraded' && copies.length > 0) {
			this.#set({ copies, upgradedIds: [...upgradedIds, event.copy.id] });
		}
	}

	/** Runs something whose drops the player sees right away. */
	ignoreDuring<T>(action: () => T): T {
		const before = this.#drops;
		try {
			return action();
		} finally {
			this.#set(before);
		}
	}

	/** Removes what the player has seen and keeps whatever arrived since. */
	dismiss(seen: Drops): void {
		this.#set({
			copies: this.#drops.copies.slice(seen.copies.length),
			upgradedIds: this.#drops.upgradedIds.slice(seen.upgradedIds.length),
		});
	}

	readonly clear = (): void => this.#set(NONE);

	#set(drops: Drops): void {
		if (drops === this.#drops) return;
		this.#drops = drops;
		for (const listener of this.#listeners) listener();
	}
}

export const unseenDrops = new UnseenDrops();
