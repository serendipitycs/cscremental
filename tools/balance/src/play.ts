import type { Content } from '@cscremental/content';
import {
	advance,
	applyCommand,
	canAscend,
	createGameState,
	incomePerSecond,
	num,
	SEATS,
	TICKS_PER_SECOND,
	type Command,
	type GameEvent,
	type GameState,
	type Num,
} from '@cscremental/sim';
import { Shooter, type Send } from './aim.ts';
import {
	type Attempt,
	bestOption,
	caseToBuy,
	enterableCupFee,
	expectedIncome,
	listOptions,
} from './buy.ts';
import type { AimSkill, Player } from './players.ts';

export interface PlayOptions {
	/** When to give up on the first ascension. */
	readonly minutes: number;
	readonly seed: string;
}

/** Something that happened, except for single shots. */
export interface Moment {
	readonly minute: number;
	readonly event: GameEvent;
	/** Cups won by then, counting this one. */
	readonly cupsWon: number;
}

/** The state at the end of a minute, and averages over it. */
export interface MinuteSample {
	readonly minute: number;
	readonly money: Num;
	/** Money per second from the team alone. */
	readonly teamIncome: Num;
	/** The part of the income that came from hits and Focus, or null without any income. */
	readonly aimingShare: number | null;
	/** From 0 to 1. */
	readonly focus: number;
	readonly upgradeLevels: Readonly<Record<string, number>>;
	/** In the order of `SEATS`, with 0 for an empty seat. */
	readonly trainingLevels: readonly number[];
	readonly cupsWon: number;
}

export interface PlayReport {
	/** Minutes until the first ascension. Null when it never came. */
	readonly ascendedAt: number | null;
	/** Minutes until subbing out unlocked. Null when it never did. */
	readonly teamCompletedAt: number | null;
	readonly moments: readonly Moment[];
	readonly samples: readonly MinuteSample[];
	/** In minutes. The longest time without buying anything, including the wait before the end. */
	readonly longestWait: { readonly from: number; readonly to: number };
	/** Commands the player needed but the rules don't have yet. */
	readonly notBuilt: readonly Command['type'][];
}

/**
 * Plays from a new game to the first ascension. It ends early when the time is up, such as for a
 * player who stops aiming too soon, or while some rules are still missing.
 */
export function play(content: Content, player: Player, options: PlayOptions): PlayReport {
	let state = createGameState(options.seed);
	const shooter = new Shooter(player.skill, options.seed);
	const moments: Moment[] = [];
	const samples: MinuteSample[] = [];
	const notBuilt = new Set<Command['type']>();

	let second = 0;
	let newEvents: GameEvent[] = [];
	let earned = { aiming: num(0), team: num(0), focus: 0 };

	const record = (events: readonly GameEvent[]) => {
		newEvents.push(...events);
		for (const event of events) {
			if (event.type === 'targetHit') earned.aiming = earned.aiming.add(event.pay);
			// Training is too frequent to list, and the samples show the levels.
			else if (event.type !== 'shotMissed' && event.type !== 'recruitTrained') {
				const { cupsWon } = event.type === 'ascended' ? event.previousRun : state.run;
				moments.push({ minute: second / 60, event, cupsWon });
			}
		}
	};
	const pass = (ticks: number) => {
		const result = advance(state, content, ticks);
		state = result.state;
		record(result.events);
	};
	const attempt: Attempt = (from, command) => {
		const result = applyCommand(from, content, command);
		if (!result.ok && result.reason === 'not-built') notBuilt.add(command.type);
		return result;
	};
	const send: Send = (command) => {
		const result = attempt(state, command);
		if (!result.ok) return false;
		state = result.state;
		record(result.events);
		return true;
	};

	/** Buys until the best choice is something to save up for. */
	const buyAll = (skill: AimSkill | null) => {
		for (;;) {
			const { money } = state.run;
			const cupFee = enterableCupFee(state, content);
			if (cupFee?.lte(money) && send({ type: 'enterCup' })) continue;
			const income = expectedIncome(state, content, skill);
			const options = listOptions(state, content, skill, attempt);
			const best = bestOption(options, { money, income, cupFee });
			if (!best || best.price.gt(money) || !send(best.command)) return;
		}
	};

	const happenedAt = (type: GameEvent['type']) =>
		moments.find(({ event }) => event.type === type)?.minute ?? null;

	let lastPurchase = 0;
	let purchases = 0;
	let longestWait = { from: 0, to: 0 };
	const recordWait = () => {
		const wait = { from: lastPurchase / 60, to: second / 60 };
		if (wait.to - wait.from > longestWait.to - longestWait.from) longestWait = wait;
	};

	while (second < options.minutes * 60 && happenedAt('ascended') === null) {
		const isAiming = !hasStopped(state, player, second / 60);
		const { team, focus } = incomePerSecond(state, content);
		earned.team = earned.team.add(team);
		earned.aiming = earned.aiming.add(focus);
		earned.focus += state.session.range.focus;

		second++;
		if (isAiming) {
			for (let tick = 0; tick < TICKS_PER_SECOND; tick++) {
				pass(1);
				const seen = newEvents;
				newEvents = [];
				shooter.act(state, content, seen, send);
			}
		} else {
			pass(TICKS_PER_SECOND);
			newEvents = [];
		}

		openCases(state, send);
		takeSide(state, isAiming, send);
		if (isAiming || !state.permanent.coachUnlocked) {
			buyAll(isAiming ? player.skill : null);
			const loot = caseToBuy(state, content);
			if (loot && loot.price.lte(state.run.money)) send(loot.command);
		}

		// Counted from the state, because the Coach buys things too.
		const bought = countPurchases(state);
		if (bought > purchases) {
			recordWait();
			lastPurchase = second;
			purchases = bought;
		}
		if (second % 60 === 0) {
			samples.push(takeSample(state, content, second / 60, earned));
			earned = { aiming: num(0), team: num(0), focus: 0 };
		}
		if (canAscend(state, content)) send({ type: 'ascend' });
	}
	recordWait();

	return {
		ascendedAt: happenedAt('ascended'),
		teamCompletedAt: happenedAt('firstTeamCompleted'),
		moments,
		samples,
		longestWait,
		notBuilt: [...notBuilt],
	};
}

/** The average over these minutes, both included. Null if a minute is missing or without income. */
export function averageAimingShare(
	{ samples }: PlayReport,
	from: number,
	to: number,
): number | null {
	const shares = samples
		.filter(({ minute }) => minute >= from && minute <= to)
		.map(({ aimingShare }) => aimingShare);
	if (shares.length <= to - from || shares.includes(null)) return null;
	return shares.reduce<number>((sum, share) => sum + share!, 0) / shares.length;
}

function hasStopped(state: GameState, { stopsAiming }: Player, minute: number): boolean {
	if (stopsAiming === 'never') return false;
	return stopsAiming === 'fullTeam' ? state.permanent.subOutUnlocked : minute >= stopsAiming;
}

/** Opening is up to the player, also for someone who stopped aiming. One case a second. */
function openCases({ permanent }: GameState, send: Send): void {
	const waiting = Object.entries(permanent.unopenedCases).find(([, count]) => count > 0);
	if (waiting) send({ type: 'openCases', caseId: waiting[0], count: 1 });
}

/** Subs in to aim, and out to leave. */
function takeSide({ run, permanent, session }: GameState, isAiming: boolean, send: Send): void {
	if (!isAiming && session.range.heldAim) send({ type: 'holdFire', aim: null });
	if (!permanent.subOutUnlocked || run.player.isIn === isAiming) return;
	send(isAiming ? { type: 'subIn', seat: run.player.seat } : { type: 'subOut' });
}

function trainingLevels({ run }: GameState): number[] {
	return SEATS.map((seat) => run.recruits[seat]?.trainingLevel ?? 0);
}

/** Levels and cases bought in this run, and cups entered. */
function countPurchases(state: GameState): number {
	const { upgradeLevels, sourceLevels, casesBought, cupsWon, activeCup } = state.run;
	const levels = [
		...Object.values(upgradeLevels),
		...Object.values(sourceLevels),
		...trainingLevels(state),
	];
	const others = casesBought + cupsWon + (activeCup ? 1 : 0);
	return levels.reduce((sum, level) => sum + level, others);
}

function takeSample(
	state: GameState,
	content: Content,
	minute: number,
	earned: { readonly aiming: Num; readonly team: Num; readonly focus: number },
): MinuteSample {
	const { money, upgradeLevels, cupsWon } = state.run;
	if (!Number.isFinite(money.mantissa) || !Number.isFinite(money.exponent) || money.lt(0)) {
		throw new Error(`Money became invalid after ${minute} minutes: ${money.toString()}`);
	}
	const total = earned.aiming.add(earned.team);
	return {
		minute,
		money,
		teamIncome: incomePerSecond(state, content).team,
		aimingShare: total.lte(0) ? null : earned.aiming.div(total).toNumber(),
		focus: earned.focus / 60,
		upgradeLevels,
		trainingLevels: trainingLevels(state),
		cupsWon,
	};
}
