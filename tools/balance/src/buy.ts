import type { Content } from '@cscremental/content';
import {
	aimUpgradePrice,
	bodyHitPay,
	casePrice,
	caseStock,
	coachPick,
	incomePerSecond,
	nextCup,
	openSources,
	SEATS,
	signingPrice,
	sourcePrice,
	trainingPrice,
	type Command,
	type CommandResult,
	type GameState,
	type Num,
} from '@cscremental/sim';
import { expectedHits } from './aim.ts';
import type { AimSkill } from './players.ts';

/** Something the player could spend money on now or later. */
export interface Option {
	readonly command: Command;
	readonly price: Num;
	/** Money per second it adds. Null for a new recruit, who is worth it for the next cup alone. */
	readonly gain: Num | null;
}

export interface Budget {
	readonly money: Num;
	/** Money per second. */
	readonly income: Num;
	/** What the player saves up for, or null when no cup can be entered. */
	readonly cupFee: Num | null;
}

/**
 * The option with the shortest time to afford it and earn it back. Skips what wouldn't pay off
 * before the next cup. The result can be too expensive, which means that the player waits for it.
 */
export function bestOption(options: readonly Option[], budget: Budget): Option | null {
	const { money, income, cupFee } = budget;
	if (income.lte(0)) return null;
	const secondsUntilCup = cupFee ? cupFee.sub(money).div(income) : null;
	let best: { option: Option; score: Num } | null = null;
	for (const option of options) {
		let score = option.price.div(income);
		if (option.gain) {
			if (option.gain.lte(0)) continue;
			const payback = option.price.div(option.gain);
			if (secondsUntilCup && payback.gt(secondsUntilCup)) continue;
			score = score.add(payback);
		}
		if (!best || score.lt(best.score)) best = { option, score };
	}
	return best?.option ?? null;
}

/** Runs a command on any state, without changing the game. */
export type Attempt = (state: GameState, command: Command) => CommandResult;

/** Everything the rules would sell for enough money. `skill` is null when the player doesn't aim. */
export function listOptions(
	state: GameState,
	content: Content,
	skill: AimSkill | null,
	attempt: Attempt,
): Option[] {
	const income = expectedIncome(state, content, skill);
	const options: Option[] = [];
	const consider = (command: Command, price: Num | null, isRecruit = false) => {
		if (!price) return;
		// Trying it out with borrowed money leaves every requirement to the rules.
		const money = state.run.money.add(price);
		const result = attempt({ ...state, run: { ...state.run, money } }, command);
		if (!result.ok) return;
		const gain = isRecruit ? null : expectedIncome(result.state, content, skill).sub(income);
		options.push({ command, price, gain });
	};

	if (skill) {
		for (const upgrade of content.aimUpgrades.values()) {
			const command: Command = { type: 'buyAimUpgrade', aimUpgradeId: upgrade.id };
			consider(command, aimUpgradePrice(state, upgrade));
		}
	}
	for (const seat of SEATS) {
		const offer = coachPick(state, content, seat);
		if (state.run.recruits[seat]) {
			consider({ type: 'train', seat, levels: 1 }, trainingPrice(state, content, seat));
		} else if (offer !== null) {
			const price = signingPrice(state, content, seat);
			consider({ type: 'signRecruit', seat, offer }, price, true);
		}
	}
	for (const circuit of openSources(state, content)) {
		consider({ type: 'buySource', circuit, levels: 1 }, sourcePrice(state, content, circuit));
	}
	return options;
}

/**
 * The cheapest case, when it costs at most 45 seconds of income. Null when none is on sale or the
 * shop is empty. The Coach has the same limit, but while the player shoots he also counts what hits
 * pay, so he buys a little sooner.
 */
export function caseToBuy(
	state: GameState,
	content: Content,
): { readonly command: Command; readonly price: Num } | null {
	if (caseStock(state) === 0) return null;
	let cheapest: { readonly command: Command; readonly price: Num } | null = null;
	for (const caseId of content.cases.keys()) {
		const price = casePrice(state, content, caseId);
		if (!price) continue;
		if (!cheapest || price.lt(cheapest.price)) {
			cheapest = { command: { type: 'buyCases', caseId, count: 1 }, price };
		}
	}
	if (!cheapest) return null;
	const income = incomePerSecond(state, content);
	return cheapest.price.lte(income.team.add(income.focus).mul(45)) ? cheapest : null;
}

/** Null while a cup runs, or when the team is too small for the next one. */
export function enterableCupFee(state: GameState, content: Content): Num | null {
	const cup = nextCup(state, content);
	if (!cup || state.run.activeCup) return null;
	const recruits = SEATS.filter((seat) => state.run.recruits[seat]).length;
	return recruits >= cup.recruitsNeeded ? cup.fee : null;
}

/** Money per second. A player who aims gets either the hits or Focus, whichever pays more. */
export function expectedIncome(state: GameState, content: Content, skill: AimSkill | null): Num {
	const { team, focus } = incomePerSecond(state, content);
	if (!skill) return team.add(focus);
	const hits = bodyHitPay(state, content).mul(expectedHits(state, content, skill));
	return team.add(hits.gt(focus) ? hits : focus);
}
