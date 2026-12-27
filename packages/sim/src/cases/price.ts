import type { Case, Content } from '@cscremental/content';
import { num, type Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import type { GameState } from '../state.ts';
import { CIRCUIT_FEE_GROWTH } from './numbers.ts';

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

/** After the first ascension, every case is on sale from the start. */
function isOnSale({ run, permanent }: GameState, content: Content, lootCase: Case): boolean {
	return permanent.ascensions > 0 || openingCup(content, lootCase) < run.cupsWon;
}

/** Its position among the cups, or -1 when the case is on sale from the start. */
function openingCup({ cups }: Content, { opensAfterCupId }: Case): number {
	return opensAfterCupId === undefined ? -1 : [...cups.keys()].indexOf(opensAfterCupId);
}

function priceRule({ run, permanent }: GameState, content: Content, lootCase: Case) {
	const { price, priceGrowth = 1, laterRuns } = lootCase;
	const championship = [...content.cups.values()].at(-1);
	if (!laterRuns || !championship || permanent.ascensions === 0) {
		return { first: num(price), growth: priceGrowth };
	}
	// Without discounts on cups, which shouldn't make cases cheaper too.
	const fee = levelPrice(championship.entryFee, CIRCUIT_FEE_GROWTH, run.startCircuit - 1);
	return { first: fee.mul(laterRuns.feeShare), growth: laterRuns.priceGrowth };
}
