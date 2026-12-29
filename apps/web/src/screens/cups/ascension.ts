import { recruitName, type Content } from '@cscremental/content';
import { formatWait } from '@cscremental/format';
import {
	canAscend,
	completedCircuit,
	fullRenownOnAscend,
	isTopTeam,
	nextCup,
	renownBuildUp,
	renownOnAscend,
	TICKS_PER_SECOND,
	type GameState,
	type Num,
} from '@cscremental/sim';
import { tourCupName } from '../tours/tour-text.ts';
import { cupName } from './cup-text.ts';
import { recruitCount } from './goal.ts';

export interface AscensionLine {
	readonly label: string;
	readonly detail: string;
}

export interface AscensionSummary {
	readonly lost: readonly AscensionLine[];
	readonly kept: readonly AscensionLine[];
	readonly renown: Num;
	/** What this circuit pays once the payout has built up. */
	readonly fullRenown: Num;
	/** The circuit it pays for. */
	readonly circuit: number;
	readonly renownAfter: Num;
}

/** What ascending right now would cost and pay. Leaves out what the player doesn't have yet. */
export function ascensionSummary(
	state: GameState,
	content: Content,
	{ amount, whole }: Record<'amount' | 'whole', (value: Num) => string>,
): AscensionSummary {
	const { run, permanent } = state;
	const names = [...content.seats.keys()].flatMap((seat) => {
		const recruit = run.recruits[seat];
		return recruit ? [recruitName(content, recruit.aliasId, seat)] : [];
	});
	const cup = run.activeCup && nextCup(state, content);
	const aimLevels = sum(run.upgradeLevels);
	const sourceLevels = sum(run.sourceLevels);
	const spares = Object.values(permanent.spares).reduce((total, { count }) => total + count, 0);
	const items = permanent.inventory.length + spares;
	const cases = sum(permanent.unopenedCases);
	const treeLevels = sum(permanent.treeLevels);
	const stars = Object.values(permanent.starredAliases).filter((alias) => alias !== null).length;

	const lost: (AscensionLine | false)[] = [
		recruitCount(state) > 0 && {
			label: 'Your team',
			detail: `${names.join(', ')}, with their training and Caliber`,
		},
		{ label: 'Cash', detail: amount(run.money) },
		aimLevels > 0 && { label: 'Aim upgrades', detail: count(aimLevels, 'level') },
		sourceLevels > 0 && { label: 'Income sources', detail: count(sourceLevels, 'level') },
		{
			label: 'Cups',
			detail: `${count(run.cupsWon, 'win')} in this run, and your place in Circuit ${run.circuit}`,
		},
		cup !== null && { label: cupName(cup, content), detail: 'In progress, with its entry fee' },
		run.tourCup !== null && {
			label: tourCupName(content, run.tourCup.seasonId),
			detail: 'In progress, with its entry fee',
		},
		run.casesBought > 0 && { label: 'Case price', detail: 'Goes back to a new run’s price' },
	];
	const kept: (AscensionLine | false)[] = [
		items > 0 && { label: 'Items', detail: `${count(items, 'copy', 'copies')} and all loadouts` },
		cases > 0 && { label: 'Unopened cases', detail: String(cases) },
		permanent.renown.gt(0) && { label: 'Renown', detail: whole(permanent.renown) },
		treeLevels > 0 && { label: 'Ascension tree', detail: count(treeLevels, 'level') },
		permanent.coachUnlocked && {
			label: 'The Coach',
			detail: 'Stays, and does nothing yet',
		},
		permanent.subOutUnlocked && { label: 'Subbing out', detail: 'No cup needs you to shoot' },
		stars > 0 && { label: 'Starred recruits', detail: `${count(stars, 'alias', 'aliases')}` },
		permanent.bestCircuit > 0 && {
			label: 'Best circuit',
			detail: `Circuit ${permanent.bestCircuit}`,
		},
	];
	const renown = renownOnAscend(state, content);
	return {
		lost: lost.filter((line) => line !== false),
		kept: kept.filter((line) => line !== false),
		renown,
		fullRenown: fullRenownOnAscend(state, content),
		circuit: completedCircuit(state, content),
		renownAfter: permanent.renown.add(renown),
	};
}

/** What the first ascension opens for good, or null in later runs. */
export function firstAscensionOpens(state: GameState, content: Content): string | null {
	if (state.permanent.ascensions > 0) return null;
	const tree = 'the Tree, where you spend Renown';
	// Without a season, Tours stay closed after ascending.
	return content.seasons.size === 0
		? `Ascending opens ${tree}.`
		: `Ascending opens ${tree}, and the Tour, with daily contracts and rewards.`;
}

export interface PayoutProgress {
	/** From 0 to 1. */
	readonly share: number;
	/** The time to play until ascending pays anything, such as "6m 00s", or null once it does. */
	readonly startsIn: string | null;
	/** The time to play until ascending pays the full amount. */
	readonly fullIn: string;
}

/** How far the payout of this run has built up, or null once it is complete. */
export function payoutProgress(state: GameState): PayoutProgress | null {
	const { share, ticksUntilStart, ticksUntilFull } = renownBuildUp(state);
	if (ticksUntilFull === 0) return null;
	const wait = (ticks: number) => formatWait(ticks / TICKS_PER_SECOND);
	return {
		share,
		startsIn: ticksUntilStart > 0 ? wait(ticksUntilStart) : null,
		fullIn: wait(ticksUntilFull),
	};
}

/**
 * Whether staying in this run slows down a player who keeps playing. The first run pays in full from
 * its start, so a full payout says nothing there. Before the team has the last rank, most of what the
 * run brings is still ahead. A running Tour cup is a reason to stay, because ascending ends it
 * without a win.
 */
export function isTimeToAscend(state: GameState, content: Content): boolean {
	return (
		state.permanent.ascensions > 0 &&
		state.run.tourCup === null &&
		isTopTeam(state.run) &&
		canAscend(state, content) &&
		payoutProgress(state) === null
	);
}

/**
 * Whether to still ask the player to confirm. `askedAfter` is how many ascensions there had been
 * when they opened the dialog, or null if they didn't. The run can also end by itself, and then the
 * question must not come back in the next one.
 */
export function isConfirmingAscension(
	askedAfter: number | null,
	state: GameState,
	content: Content,
): boolean {
	return askedAfter === state.permanent.ascensions && canAscend(state, content);
}

/** What still has to happen in this run before the player can ascend. */
export function missingForAscension(state: GameState, content: Content): string {
	const { circuit, cupsWon } = state.run;
	// Where a later run starts, and so what it takes, is only known once the team is complete.
	if (state.permanent.ascensions > 0 && recruitCount(state) < content.seats.size) {
		return 'Sign your whole team first. Its strength decides where the run starts.';
	}
	// Later runs start above circuits that count as finished, so only the cup is missing.
	if (completedCircuit(state, content) > 0) return 'Win one cup in this run to ascend.';
	const cups = [...content.cups.values()];
	const left = cups.length - cupsWon;
	const last = cups.at(-1);
	if (!last || left < 1) return `Finish Circuit ${circuit} to ascend.`;
	if (left === 1) return `Win the ${last.name} to ascend.`;
	return `Win ${left} more cups to ascend. The last one is the ${last.name}.`;
}

function sum(record: Readonly<Record<string, number>>): number {
	return Object.values(record).reduce((total, value) => total + value, 0);
}

function count(value: number, one: string, many = `${one}s`): string {
	return `${value} ${value === 1 ? one : many}`;
}
