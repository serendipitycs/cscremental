import { recruitName, type Content } from '@cscremental/content';
import {
	canAscend,
	completedCircuit,
	nextCup,
	renownOnAscend,
	type GameState,
	type Num,
} from '@cscremental/sim';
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
		run.casesBought > 0 && { label: 'Case price', detail: 'Goes back to a new run’s price' },
	];
	const kept: (AscensionLine | false)[] = [
		items > 0 && { label: 'Items', detail: `${count(items, 'copy', 'copies')} and all loadouts` },
		cases > 0 && { label: 'Unopened cases', detail: String(cases) },
		permanent.renown.gt(0) && { label: 'Renown', detail: whole(permanent.renown) },
		treeLevels > 0 && { label: 'Ascension tree', detail: count(treeLevels, 'level') },
		permanent.coachUnlocked && { label: 'The Coach', detail: 'Works from the first minute' },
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
		circuit: completedCircuit(state, content),
		renownAfter: permanent.renown.add(renown),
	};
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
