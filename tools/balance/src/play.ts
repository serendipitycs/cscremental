import type { Content } from '@cscremental/content';
import {
	canAscend,
	incomePerSecond,
	num,
	type Command,
	type GameEvent,
	type GameState,
	type Num,
} from '@cscremental/sim';
import { Person } from './person.ts';
import type { Player } from './players.ts';
import { countPurchases, trainingLevels } from './purchases.ts';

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
	const moments: Moment[] = [];
	const samples: MinuteSample[] = [];
	const nothing = () => ({ aiming: num(0), team: num(0), focus: 0 });
	let earned = nothing();

	const person = new Person(content, player, options.seed, (events) => {
		for (const event of events) {
			if (event.type === 'targetHit') earned.aiming = earned.aiming.add(event.pay);
			// Training is too frequent to list, and the samples show the levels.
			else if (event.type !== 'shotMissed' && event.type !== 'recruitTrained') {
				const { cupsWon } = event.type === 'ascended' ? event.previousRun : person.state.run;
				moments.push({ minute: person.second / 60, event, cupsWon });
			}
		}
	});
	const happenedAt = (type: GameEvent['type']) =>
		moments.find(({ event }) => event.type === type)?.minute ?? null;

	let lastPurchase = 0;
	let purchases = 0;
	let longestWait = { from: 0, to: 0 };
	const recordWait = () => {
		const wait = { from: lastPurchase / 60, to: person.second / 60 };
		if (wait.to - wait.from > longestWait.to - longestWait.from) longestWait = wait;
	};

	while (person.second < options.minutes * 60 && happenedAt('ascended') === null) {
		const { team, focus } = incomePerSecond(person.state, content);
		earned = {
			team: earned.team.add(team),
			aiming: earned.aiming.add(focus),
			focus: earned.focus + person.state.session.range.focus,
		};
		person.playSecond();

		// Counted from the state, because the Coach buys things too.
		const bought = countPurchases(person.state);
		if (bought > purchases) {
			recordWait();
			lastPurchase = person.second;
			purchases = bought;
		}
		if (person.second % 60 === 0) {
			samples.push(takeSample(person.state, content, person.second / 60, earned));
			earned = nothing();
		}
		if (canAscend(person.state, content)) person.send({ type: 'ascend' });
	}
	recordWait();

	return {
		ascendedAt: happenedAt('ascended'),
		teamCompletedAt: happenedAt('firstTeamCompleted'),
		moments,
		samples,
		longestWait,
		notBuilt: [...person.notBuilt],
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
