/** State of an sfc32 generator: four unsigned 32-bit integers, so it saves as plain JSON. */
export type RngState = readonly [number, number, number, number];

export interface Roll<T> {
	readonly value: T;
	readonly rng: RngState;
}

const WARM_UP_ROUNDS = 15;

export function seedRng(seed: string): RngState {
	let hash = 2166136261;
	for (let index = 0; index < seed.length; index++) {
		hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
	}
	const word = () => {
		hash = (hash + 0x9e3779b9) | 0;
		let mixed = Math.imul(hash ^ (hash >>> 16), 0x21f0aaad);
		mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);
		return (mixed ^ (mixed >>> 15)) >>> 0;
	};
	let rng: RngState = [word(), word(), word(), 1];
	for (let round = 0; round < WARM_UP_ROUNDS; round++) rng = nextUint32(rng).rng;
	return rng;
}

export function nextUint32([a, b, c, counter]: RngState): Roll<number> {
	const value = (((a + b) | 0) + counter) | 0;
	return {
		value: value >>> 0,
		rng: [
			(b ^ (b >>> 9)) >>> 0,
			(c + (c << 3)) >>> 0,
			(((c << 21) | (c >>> 11)) + value) >>> 0,
			(counter + 1) >>> 0,
		],
	};
}

/** Picks one entry with a chance proportional to its weight. */
export function rollWeighted<T extends { readonly weight: number }>(
	rng: RngState,
	entries: readonly T[],
): Roll<T> {
	const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
	const roll = nextUint32(rng);
	let remaining = (roll.value / 2 ** 32) * total;
	for (const entry of entries) {
		remaining -= entry.weight;
		if (remaining < 0) return { value: entry, rng: roll.rng };
	}
	throw new Error('rollWeighted needs at least one entry with a positive weight');
}
