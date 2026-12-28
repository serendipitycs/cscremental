import { recruitName, type Content } from '@cscremental/content';
import { countOf, nextCup, SEATS, trainingPrice, type GameState, type Num } from '@cscremental/sim';
import { cupName } from '../cups/cup-text.ts';

/** Training that cost less than this share of the away pay is left out. */
const WORTH_NAMING = 0.001;

/**
 * What changed while the welcome-back summary was open. The Coach spends as soon as the game runs,
 * so the cash behind the summary can be far below the away pay. Late in the game he also trains
 * recruits for almost nothing, which doesn't explain where the pay went.
 */
export function coachPurchases(
	before: GameState,
	after: GameState,
	content: Content,
	awayPay: Num,
): string[] {
	const bought: string[] = [];

	for (const upgrade of content.aimUpgrades.values()) {
		const gained =
			countOf(after.run.upgradeLevels, upgrade.id) - countOf(before.run.upgradeLevels, upgrade.id);
		if (gained === 1) bought.push(upgrade.name);
		else if (gained > 1) bought.push(`${upgrade.name} ×${gained}`);
	}

	for (const seat of SEATS) {
		const start = before.run.recruits[seat];
		const now = after.run.recruits[seat];
		if (!start || !now || now.trainingLevel <= start.trainingLevel) continue;
		const gained = now.trainingLevel - start.trainingLevel;
		const price = trainingPrice(before, content, seat, gained);
		if (price?.lt(awayPay.mul(WORTH_NAMING))) continue;
		const name = recruitName(content, now.aliasId, seat);
		bought.push(gained === 1 ? `training for ${name}` : `training for ${name} ×${gained}`);
	}

	const circuits = new Set([
		...Object.keys(before.run.sourceLevels),
		...Object.keys(after.run.sourceLevels),
	]);
	for (const circuit of [...circuits].sort((a, b) => Number(a) - Number(b))) {
		const gained =
			countOf(after.run.sourceLevels, circuit) - countOf(before.run.sourceLevels, circuit);
		if (gained === 1) bought.push(`Circuit ${circuit} source`);
		else if (gained > 1) bought.push(`Circuit ${circuit} source ×${gained}`);
	}

	const cases = after.run.casesBought - before.run.casesBought;
	if (cases === 1) bought.push('1 case');
	else if (cases > 1) bought.push(`${cases} cases`);

	const entered =
		after.run.cupsWon -
		before.run.cupsWon +
		(after.run.activeCup ? 1 : 0) -
		(before.run.activeCup ? 1 : 0);
	if (entered > 0) {
		const cup = nextCup(before, content) ?? nextCup(after, content);
		const name = cup ? cupName(cup, content) : 'a cup';
		bought.push(entered === 1 ? `the ${name} fee` : `${entered} cup fees`);
	}

	return bought;
}

/** "a, b and c", for a sentence. */
export function joinList(parts: readonly string[]): string {
	if (parts.length <= 1) return parts[0] ?? '';
	if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
	return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}
