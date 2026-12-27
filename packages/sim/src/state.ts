import { num, type Num } from './num.ts';
import { seedRng, type RngState } from './rng.ts';

/** Lost when a new run starts. */
export interface RunState {
	/** Ticks since the run started. */
	readonly tick: number;
	readonly money: Num;
	/** Upgrade id to level. */
	readonly upgradeLevels: Readonly<Record<string, number>>;
}

/** A copy's star rating. New copies start at 1. */
export type Stars = 1 | 2 | 3 | 4 | 5;

/** How the player got a copy. Every way to get an item adds its own kind. */
export type CopyOrigin = { readonly kind: 'case'; readonly caseId: string };

/** One owned item. Copies of the same item stay separate, because each has its own stars. */
export interface OwnedCopy {
	/** Unique within a save and never reused. */
	readonly id: number;
	readonly itemId: string;
	readonly stars: Stars;
	readonly origin: CopyOrigin;
}

/** Kept across runs. */
export interface PermanentState {
	/** Lives here so that starting a new run can't replay the same rolls. */
	readonly rng: RngState;
	/** Oldest first. */
	readonly inventory: readonly OwnedCopy[];
	readonly nextCopyId: number;
	/** Ids of equipped copies. */
	readonly loadout: readonly number[];
	/** Ids of owned ascension tree nodes. */
	readonly treeNodes: readonly string[];
}

export interface GameState {
	readonly run: RunState;
	readonly permanent: PermanentState;
}

export function createRunState(): RunState {
	return { tick: 0, money: num(0), upgradeLevels: {} };
}

export function createGameState(seed: string): GameState {
	return {
		run: createRunState(),
		permanent: { rng: seedRng(seed), inventory: [], nextCopyId: 1, loadout: [], treeNodes: [] },
	};
}

/** Adds a new 1-star copy of an item. */
export function addCopy(
	permanent: PermanentState,
	itemId: string,
	origin: CopyOrigin,
): PermanentState {
	const copy: OwnedCopy = { id: permanent.nextCopyId, itemId, stars: 1, origin };
	return {
		...permanent,
		inventory: [...permanent.inventory, copy],
		nextCopyId: permanent.nextCopyId + 1,
	};
}

/** Reads a count from an id-keyed record. An id such as "constructor" must not hit the prototype. */
export function countOf(record: Readonly<Record<string, number>>, id: string): number {
	return Object.hasOwn(record, id) ? (record[id] ?? 0) : 0;
}
