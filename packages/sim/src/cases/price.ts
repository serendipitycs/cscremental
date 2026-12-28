import type { Case, Content } from '@cscremental/content';
import { circuitFee } from '../circuits/index.ts';
import { num, type Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { SEATS, type GameState } from '../state.ts';

/** The price of the next cases, or null while they aren't on sale. */
export function casePrice(
	state: GameState,
	content: Content,
	caseId: string,
	count = 1,
): Num | null {
	const lootCase = content.cases.get(caseId);
	if (!lootCase || !isOnSale(state, content, lootCase)) return null;
	const { first, growth } = priceRule(state, content, lootCase);
	return levelPrice(first, growth, state.run.casesBought, count);
}

/** The case on sale that opened last, which is the one to give away. */
export function newestCase(state: GameState, content: Content): Case | null {
	let newest: Case | null = null;
	for (const lootCase of content.cases.values()) {
		if (!isOnSale(state, content, lootCase)) continue;
		if (!newest || openingCup(content, lootCase) > openingCup(content, newest)) newest = lootCase;
	}
	return newest;
}

/**
 * After the first ascension, every case is on sale once the team is signed. Until then it isn't placed
 * yet, so prices would still be those of Circuit 1, while items already raise the pay for every hit.
 */
function isOnSale({ run, permanent }: GameState, content: Content, lootCase: Case): boolean {
	if (permanent.ascensions > 0) return SEATS.every((seat) => run.recruits[seat]);
	return openingCup(content, lootCase) < run.cupsWon;
}

/** Its position among the cups, or -1 when the case is on sale from the start. */
function openingCup({ cups }: Content, { opensAfterCupId }: Case): number {
	return opensAfterCupId === undefined ? -1 : [...cups.keys()].indexOf(opensAfterCupId);
}

function priceRule({ run, permanent }: GameState, content: Content, lootCase: Case) {
	const { price, priceGrowth = 1, laterRuns } = lootCase;
	// Without discounts on cups, which shouldn't make cases cheaper too.
	const fee = circuitFee(content, run.startCircuit);
	if (!laterRuns || !fee || permanent.ascensions === 0) {
		return { first: num(price), growth: priceGrowth };
	}
	return { first: fee.mul(laterRuns.feeShare), growth: laterRuns.priceGrowth };
}
