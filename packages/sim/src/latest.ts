import type { Content } from '@cscremental/content';
import type { GameState } from './state.ts';

/**
 * Keeps the latest result of a function for as long as nothing it reads has changed. Bonuses from
 * items, traits and the tree are read many times per tick but change only a few times per minute.
 *
 * `partsOf` must list everything that `compute` reads. State is immutable, so comparing the parts
 * with `===` is enough. `latest.spec.ts` changes one part of the state at a time to check the lists, so
 * add new uses there.
 */
export function keepLatest<T>(
	partsOf: (state: GameState, content: Content) => readonly unknown[],
	compute: (state: GameState, content: Content) => T,
): (state: GameState, content: Content) => T {
	let latest: { readonly parts: readonly unknown[]; readonly result: T } | null = null;
	return (state, content) => {
		const parts = partsOf(state, content);
		if (latest && isSame(parts, latest.parts)) return latest.result;
		const result = compute(state, content);
		latest = { parts, result };
		return result;
	};
}

function isSame(a: readonly unknown[], b: readonly unknown[]): boolean {
	return a.length === b.length && a.every((part, index) => part === b[index]);
}
