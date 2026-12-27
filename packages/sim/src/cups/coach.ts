import type { Content } from '@cscremental/content';
import { casePrice } from '../cases/index.ts';
import { openSources, sourcePrice } from '../circuits/index.ts';
import type { Command } from '../commands.ts';
import { incomePerSecond } from '../income.ts';
import { modifiedNumber } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import { aimUpgradePrice, bodyHitPay, isShooting, RANGE } from '../range/index.ts';
import type { FeatureRules, Rules } from '../rules.ts';
import { countOf, SEATS, type GameState } from '../state.ts';
import { trainingPrice } from '../team/index.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { cupBlocker, nextCup } from './index.ts';
import { COACH } from './numbers.ts';

/**
 * The Coach buys upgrades, training, income sources and cases, enters cups, and opens cases while
 * the player is away. Everything goes through `rules.apply`, so he pays what a player pays. Picking
 * recruits and equipping items belong to `recruits/` and `items/`.
 */
export const coachRules: FeatureRules<never> = {
	commands: {},

	onEvent: (state, event) =>
		event.type === 'firstTeamCompleted'
			? { ...state, permanent: { ...state.permanent, coachUnlocked: true } }
			: state,

	onTick: (state, rules) => {
		if (!state.permanent.coachUnlocked) return state;
		// Comparing every purchase takes a while, so he does it once per second.
		if (state.run.tick % TICKS_PER_SECOND !== 0) return state;
		return spendMoney(openWaitingCase(state, rules), rules);
	},
};

function openWaitingCase(state: GameState, { apply }: Rules): GameState {
	const isAway = state.session.idleTicks >= COACH.opensCasesAfterSeconds * TICKS_PER_SECOND;
	if (!isAway || isShooting(state)) return state;
	for (const [caseId, count] of Object.entries(state.permanent.unopenedCases)) {
		if (count === 0) continue;
		const result = apply(state, { type: 'openCases', caseId, count: 1 });
		if (typeof result !== 'string') return result;
	}
	return state;
}

function spendMoney(state: GameState, { content, apply }: Rules): GameState {
	const refused = new Set<string>();
	let next = state;
	for (let count = 0; count < COACH.purchasesPerSecond; count++) {
		const command = choosePurchase(next, content, (option) => !refused.has(JSON.stringify(option)));
		if (!command) break;
		const result = apply(next, command);
		// Without this, one refusal would keep him from buying anything else.
		if (typeof result === 'string') refused.add(JSON.stringify(command));
		else next = result;
	}
	return next;
}

interface Purchase {
	readonly command: Command;
	readonly price: Num;
	/** Money per second that it adds. */
	readonly gain: Num;
}

/** What to buy right now, or null to save up. */
function choosePurchase(
	state: GameState,
	content: Content,
	isAllowed: (command: Command) => boolean,
): Command | null {
	const { money } = state.run;
	const income = expectedIncome(state, content);

	const cheapCase = cheapestCase(state, content, isAllowed);
	if (cheapCase?.price.lte(money) && cheapCase.price.lte(income.mul(COACH.caseSeconds))) {
		return cheapCase.command;
	}

	const enterCup: Command = { type: 'enterCup' };
	const blocker = isAllowed(enterCup) ? cupBlocker(state, content) : 'unavailable';
	if (blocker === null) return enterCup;
	const missingFee = blocker === 'too-expensive' ? nextCup(state, content)!.fee.sub(money) : null;

	const aimUpgrades = aimUpgradePurchases(state, content, income).filter(({ command }) =>
		isAllowed(command),
	);
	const tool = aimUpgrades.find(({ price }) => price.lte(income.mul(COACH.toolSeconds)));
	if (tool?.price.lte(money)) return tool.command;

	let best: { readonly purchase: Purchase; readonly score: Num } | null = null;
	for (const purchase of [...aimUpgrades, ...teamPurchases(state, content, income)]) {
		const { command, price, gain } = purchase;
		if (gain.lte(0) || !isAllowed(command)) continue;
		// While he saves for a cup, he only buys what pays for itself before he could enter. Both
		// sides are multiplied by the income and the gain, because the income can be zero.
		if (missingFee && price.mul(income).gt(missingFee.mul(gain))) continue;
		// The time to afford it plus the time to earn it back, also multiplied by the income.
		const score = price.add(price.mul(income).div(gain));
		if (!best || score.lt(best.score)) best = { purchase, score };
	}
	return best?.purchase.price.lte(money) ? best.purchase.command : null;
}

function cheapestCase(
	state: GameState,
	content: Content,
	isAllowed: (command: Command) => boolean,
): { readonly command: Command; readonly price: Num } | null {
	let cheapest: { readonly command: Command; readonly price: Num } | null = null;
	for (const caseId of content.cases.keys()) {
		const command: Command = { type: 'buyCases', caseId, count: 1 };
		const price = casePrice(state, content, caseId);
		if (!price || !isAllowed(command)) continue;
		if (!cheapest || price.lt(cheapest.price)) cheapest = { command, price };
	}
	return cheapest;
}

function teamPurchases(state: GameState, content: Content, income: Num): Purchase[] {
	const { run } = state;
	const purchases: Purchase[] = [];
	const add = (command: Command, price: Num | null, after: Partial<GameState['run']>) => {
		if (!price) return;
		const next = { ...state, run: { ...run, ...after } };
		purchases.push({ command, price, gain: expectedIncome(next, content).sub(income) });
	};

	for (const seat of SEATS) {
		const recruit = run.recruits[seat];
		if (!recruit) continue;
		const trained = { ...recruit, trainingLevel: recruit.trainingLevel + 1 };
		add({ type: 'train', seat, levels: 1 }, trainingPrice(state, content, seat), {
			recruits: { ...run.recruits, [seat]: trained },
		});
	}
	for (const circuit of openSources(state, content)) {
		const level = countOf(run.sourceLevels, String(circuit)) + 1;
		add({ type: 'buySource', circuit, levels: 1 }, sourcePrice(state, content, circuit), {
			sourceLevels: { ...run.sourceLevels, [circuit]: level },
		});
	}
	return purchases;
}

function aimUpgradePurchases(state: GameState, content: Content, income: Num): Purchase[] {
	const levels = state.run.upgradeLevels;
	return [...content.aimUpgrades.values()].flatMap((upgrade) => {
		const { id, maxLevel = Infinity, requires } = upgrade;
		const level = countOf(levels, id);
		if (level >= maxLevel || requires.some((other) => countOf(levels, other) === 0)) return [];
		const upgradeLevels = { ...levels, [id]: level + 1 };
		const next = { ...state, run: { ...state.run, upgradeLevels } };
		return {
			command: { type: 'buyAimUpgrade', aimUpgradeId: id },
			price: aimUpgradePrice(state, upgrade),
			gain: expectedIncome(next, content).sub(income),
		};
	});
}

/** Money per second, with an estimate for the range while the player shoots. */
function expectedIncome(state: GameState, content: Content): Num {
	const { team, focus } = incomePerSecond(state, content);
	return team.add(focus).add(expectedHitPay(state, content));
}

/** Counts every shot as a body hit. For a typical player, misses roughly cancel out headshots. */
function expectedHitPay(state: GameState, content: Content): Num {
	if (!state.run.player.isIn || !isShooting(state)) return num(0);
	const shots = modifiedNumber(state, content, 'fireRate', RANGE.fireRate);
	return bodyHitPay(state, content).mul(Math.min(shots, RANGE.maxHitsPerSecond));
}
