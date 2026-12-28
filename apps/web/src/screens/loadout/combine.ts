import type { OwnedCopy } from '@cscremental/sim';

const MOST_STARS = 5;

/** The first copy gains the star, and the other two are used up. */
export type Combine = readonly [OwnedCopy, OwnedCopy, OwnedCopy];

/** What a stack can be combined into without touching a locked copy or emptying a loadout slot. */
interface Usable {
	readonly worn: OwnedCopy[];
	readonly loose: OwnedCopy[];
}

type Places = Pick<ReadonlyMap<number, unknown>, 'has'>;

function usable(copies: readonly OwnedCopy[], places: Places): Usable {
	const worn: OwnedCopy[] = [];
	const loose: OwnedCopy[] = [];
	for (const copy of copies) {
		if (copy.locked || copy.stars === MOST_STARS) continue;
		(places.has(copy.id) ? worn : loose).push(copy);
	}
	return { worn, loose };
}

/** How many of the combines raise a copy that a seat uses, which takes two loose ones each. */
const wornCombines = ({ worn, loose }: Usable) =>
	Math.min(worn.length, Math.floor(loose.length / 2));

export function countCombines(copies: readonly OwnedCopy[], places: Places): number {
	const parts = usable(copies, places);
	const raised = wornCombines(parts);
	return raised + Math.floor((parts.loose.length - raised * 2) / 3);
}

/**
 * Every combine a stack allows, in the order to do them. Copies in a loadout go first, because they
 * raise income at once. The two that are used up are always the most worn ones, so the good wear
 * stays spread over as many copies as possible.
 */
export function planCombines(copies: readonly OwnedCopy[], places: Places): Combine[] {
	const parts = usable(copies, places);
	const byWear = (a: OwnedCopy, b: OwnedCopy) => a.wear - b.wear;
	const worn = parts.worn.sort(byWear);
	const loose = parts.loose.sort(byWear);

	const plan: Combine[] = [];
	const total = countCombines(copies, places);
	const raised = wornCombines(parts);
	for (let index = 0; index < total; index++) {
		const target = index < raised ? worn[index]! : loose[index - raised]!;
		plan.push([target, loose.pop()!, loose.pop()!]);
	}
	return plan;
}

/** A combined copy keeps the best wear of the three. */
export const wearAfter = (combine: Combine) => Math.min(...combine.map(({ wear }) => wear));
