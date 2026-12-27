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

/** Kept across runs. */
export interface PermanentState {
	/** Lives here so that starting a new run can't replay the same rolls. */
	readonly rng: RngState;
	/** Item id to number owned. */
	readonly inventory: Readonly<Record<string, number>>;
	/** Ids of equipped items. */
	readonly loadout: readonly string[];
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
		permanent: { rng: seedRng(seed), inventory: {}, loadout: [], treeNodes: [] },
	};
}

/** Reads a count from an id-keyed record. An id such as "constructor" must not hit the prototype. */
export function countOf(record: Readonly<Record<string, number>>, id: string): number {
	return Object.hasOwn(record, id) ? (record[id] ?? 0) : 0;
}
