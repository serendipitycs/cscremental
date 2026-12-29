import type { Content } from '@cscremental/content';
import { casePrice, caseStock } from '../cases/index.ts';
import { openSources, sourcePrice } from '../circuits/index.ts';
import type { Command } from '../commands.ts';
import { incomePerSecond } from '../income.ts';
import { modifiedNumber } from '../modifiers.ts';
import type { Num } from '../num.ts';
import { aimUpgradePrice, bodyHitPay, isShooting, RANGE } from '../range/index.ts';
import { coachIsWorking } from '../recruits/index.ts';
import type { FeatureRules, Rules } from '../rules.ts';
import { countOf, SEATS, type GameState } from '../state.ts';
import { affordableTraining, trainingPrice } from '../team/index.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { currentSeason, isTourCase } from '../tours/index.ts';
import { cupBlocker, nextCup } from './index.ts';
import { COACH } from './numbers.ts';

/**
 * The Coach buys upgrades, training, income sources and cases, and enters cups. Everything goes
 * through `rules.apply`, so he pays what a player pays. Unlocking him and picking recruits belong to
 * `recruits/`, equipping items to `items/`, and opening cases to `cases/`.
 */
export const coachRules: FeatureRules<never> = {
	commands: {},

	onTick: (state, rules) => {
		if (!coachIsWorking(state)) return state;
		// Comparing every purchase takes a while, so he does it once per second.
		if (state.run.tick % TICKS_PER_SECOND !== 0) return state;
		const { state: next, isDone } = spendMoney(state, rules);
		return isDone ? trainAlmostFree(next, rules, { levels: 1 }) : next;
	},

	// Recruits keep training while the game is closed. The event comes after the pay.
	onEvent: (state, event, rules) => {
		if (event.type !== 'awayIncomePaid' || !coachIsWorking(state)) return state;
		return trainAlmostFree(state, rules, { levels: Math.floor(event.seconds), whileAway: true });
	},
};

/**
 * Trains every recruit by up to `levels`, as long as it costs almost nothing. Late in a run it no
 * longer raises income, because an amount keeps only about 15 digits, so nothing else would train
 * them. The price disappears from the cash in the same way, so this practically never delays another
 * purchase.
 */
function trainAlmostFree(
	state: GameState,
	{ content, apply }: Rules,
	{ levels, ...away }: { readonly levels: number; readonly whileAway?: true },
): GameState {
	let next = state;
	for (const seat of SEATS) {
		const money = next.run.money.mul(COACH.almostFreeShare);
		const count = Math.min(
			levels,
			affordableTraining({ ...next, run: { ...next.run, money } }, content, seat),
		);
		if (count < 1) continue;
		const result = apply(next, { type: 'train', seat, levels: count, ...away });
		if (typeof result !== 'string') next = result;
	}
	return next;
}

/**
 * `isDone` is false when more purchases wait for the next second. Training in between could change
 * what he picks then.
 */
function spendMoney(
	state: GameState,
	{ content, apply }: Rules,
): { readonly state: GameState; readonly isDone: boolean } {
	const refused = new Set<string>();
	let next = state;
	for (let count = 0; count < COACH.purchasesPerSecond; count++) {
		const command = choosePurchase(next, content, (option) => !refused.has(JSON.stringify(option)));
		if (!command) return { state: next, isDone: true };
		const result = apply(next, command);
		// Without this, one refusal would keep him from buying anything else.
		if (typeof result === 'string') refused.add(JSON.stringify(command));
		else next = result;
	}
	return { state: next, isDone: false };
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
	const tool = aimUpgrades.find(
		({ isTool, price }) => isTool && price.lte(income.mul(COACH.toolSeconds)),
	);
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

/**
 * Leaves the cases of a Tour to the player, because their few items fill fewer slots. They share the
 * stock with the others, so during a season he also keeps some of it free for them.
 */
function cheapestCase(
	state: GameState,
	content: Content,
	isAllowed: (command: Command) => boolean,
): { readonly command: Command; readonly price: Num } | null {
	const stock = caseStock(state);
	const kept = currentSeason(state, content) ? COACH.stockLeftInSeason : 0;
	if (stock !== null && stock <= kept) return null;
	let cheapest: { readonly command: Command; readonly price: Num } | null = null;
	for (const caseId of content.cases.keys()) {
		if (isTourCase(content, caseId)) continue;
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

interface AimPurchase extends Purchase {
	/** Useful even when hits pay nothing, because it makes shooting easier. */
	readonly isTool: boolean;
}

function aimUpgradePurchases(state: GameState, content: Content, income: Num): AimPurchase[] {
	const levels = state.run.upgradeLevels;
	return [...content.aimUpgrades.values()].flatMap((upgrade) => {
		const { id, maxLevel = Infinity, requires, unlocks, modifiers } = upgrade;
		const level = countOf(levels, id);
		if (level >= maxLevel || requires.some((other) => countOf(levels, other) === 0)) return [];
		const upgradeLevels = { ...levels, [id]: level + 1 };
		const next = { ...state, run: { ...state.run, upgradeLevels } };
		const easier = modifiers.some(({ stat }) => stat === 'extraTargets' || stat === 'headHitbox');
		return {
			command: { type: 'buyAimUpgrade', aimUpgradeId: id },
			price: aimUpgradePrice(state, upgrade),
			gain: expectedIncome(next, content).sub(income),
			isTool: unlocks.length > 0 || easier,
		};
	});
}

/**
 * Money per second. While the player shoots, hits only pay what they are worth beyond the Focus
 * income, and what one hit can't cover is left for the next. So over time the player gets the higher
 * of the two.
 */
function expectedIncome(state: GameState, content: Content): Num {
	if (!state.run.player.isIn || !isShooting(state)) {
		const { team, focus } = incomePerSecond(state, content);
		return team.add(focus);
	}
	const { team, focus } = incomePerSecond(withUsualFocus(state), content);
	const hits = hitWorthPerSecond(state, content);
	return team.add(hits.gt(focus) ? hits : focus);
}

/** An upgrade takes longer to pay off than the bar takes to fill, so a bar that is still low misleads. */
function withUsualFocus(state: GameState): GameState {
	const { range } = state.session;
	const focus = Math.max(range.focus, COACH.usualFocus);
	return { ...state, session: { ...state.session, range: { ...range, focus } } };
}

/** Counts every shot as a body hit. For a typical player, misses roughly cancel out headshots. */
function hitWorthPerSecond(state: GameState, content: Content): Num {
	const shots = modifiedNumber(state, content, 'fireRate', RANGE.fireRate);
	return bodyHitPay(state, content).mul(Math.min(shots, RANGE.maxHitsPerSecond));
}
