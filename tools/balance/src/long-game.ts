import type { Content, TreeNode } from '@cscremental/content';
import {
	canAscend,
	circuitsGained,
	copyPower,
	createRunState,
	modifiedAmount,
	nodeLevel,
	nodePrice,
	nodeRefusal,
	num,
	openSlots,
	RARITIES,
	RENOWN_PER_CIRCUIT,
	SEATS,
	slotPower,
	spareItems,
	SPARES_PER_ITEM,
	TICKS_PER_SECOND,
	type GameEvent,
	type GameState,
	type Num,
	type RunState,
} from '@cscremental/sim';
import type { Send } from './aim.ts';
import { Person } from './person.ts';
import type { Player } from './players.ts';
import { countLevels, countPurchases } from './purchases.ts';

/** How somebody plays on after the first run. */
export interface LongGamePlan {
	/** The highest level they buy of a tree node, by its id. 0 skips it. Without a limit if left out. */
	readonly nodeLimits?: Readonly<Record<string, number>>;
	/**
	 * When they end a run themselves, if the Coach hasn't yet: after this many cups or minutes. Without
	 * it, runs end by themselves once cups get slow, which is what the tree's first node does.
	 */
	readonly leavesAfter?: { readonly cups: number } | { readonly minutes: number };
}

export interface LongGameOptions extends LongGamePlan {
	readonly seed: string;
	/** Stops after the run in which all of these are reached. */
	readonly until: {
		readonly ascensions?: number;
		/** The best circuit so far. */
		readonly circuit?: number;
		/** How many circuits items and the tree carry a team, as in `RunReport.strength`. */
		readonly strength?: number;
	};
	/** Gives up after this many hours with the game open. */
	readonly hours: number;
}

export interface RunReport {
	/** 1 for the first run. */
	readonly run: number;
	readonly minutes: number;
	/** With the game open, from the very start to the end of this run. */
	readonly hours: number;
	/** The highest circuit finished. */
	readonly circuit: number;
	/** Until everyone has the top rank. Null if that never happened, as in the first run. */
	readonly climbMinutes: number | null;
	readonly cupsWon: number;
	/** Without free ones. */
	readonly casesBought: number;
	/** Bought and free, once opened. Some of them wait for the end of the run, or for the next one. */
	readonly casesOpened: number;
	/** Levels bought. Those that come free with a new team or its placement don't count. */
	readonly levelsBought: number;
	/** In minutes. The longest time without buying a level or a case, or entering a cup. */
	readonly longestWait: number;
	readonly renown: number;
	/** Of the full payout for this circuit. */
	readonly renownShare: number;
	/** The average, from 0 to 1. */
	readonly focus: number;
	/** What items multiply income by at the end, with every rank reached. */
	readonly itemPower: Num;
	readonly treePower: Num;
	/** Both together, in circuits. A full run ends a few circuits below it. */
	readonly strength: number;
}

export interface LongGameReport {
	readonly runs: readonly RunReport[];
	/** Hours with the game open until each new best circuit. */
	readonly hoursToCircuit: ReadonlyMap<number, number>;
	/** The run in which the first level of each tree node was bought. */
	readonly firstBought: ReadonlyMap<string, number>;
	readonly end: GameState;
}

/** What the current run has announced. */
interface Heard {
	ended: Extract<GameEvent, { type: 'ascended' }> | null;
	wasPlaced: boolean;
	climbedAt: number | null;
	casesOpened: number;
}

/**
 * Plays run after run. Between runs they spend Renown on the cheapest tree node they can buy, and the
 * Coach equips the best items. They never pin a weaker item, so they never get cheaper cases that way.
 */
export function playLongGame(
	content: Content,
	player: Player,
	options: LongGameOptions,
): LongGameReport {
	const { hours } = options;
	const { ascensions = 0, circuit = 0, strength = 0 } = options.until;
	const runs: RunReport[] = [];
	const hoursToCircuit = new Map<number, number>();
	const firstBought = new Map<string, number>();

	const heard: Heard = { ended: null, wasPlaced: false, climbedAt: null, casesOpened: 0 };
	const person = new Person(content, player, options.seed, (events) => {
		for (const event of events) {
			if (event.type === 'ascended') heard.ended = event;
			if (event.type === 'casesOpened') heard.casesOpened += event.copies.length;
			if (event.type === 'teamPlaced') heard.wasPlaced = true;
			if (event.type === 'rankReached' && event.rank === 'legend') {
				heard.climbedAt ??= person.second;
			}
			if (event.type === 'circuitWon' && event.isNewBest) {
				for (let skipped = event.newCircuits - 1; skipped >= 0; skipped--) {
					hoursToCircuit.set(event.circuit - skipped, person.second / 3600);
				}
			}
		}
	});

	const isDone = () =>
		person.second >= hours * 3600 ||
		(runs.length >= ascensions &&
			person.state.permanent.bestCircuit >= circuit &&
			(runs.at(-1)?.strength ?? 0) >= strength);

	while (!isDone()) {
		const start = person.second;
		let focus = 0;
		let levelsBought = 0;
		let lastPurchase = start;
		let longestWait = 0;
		const recordWait = () => {
			longestWait = Math.max(longestWait, person.second - lastPurchase);
		};
		Object.assign(heard, { ended: null, climbedAt: null, casesOpened: 0 } satisfies Partial<Heard>);

		while (!heard.ended && person.second < hours * 3600) {
			const before = person.state;
			focus += before.run.player.isIn ? before.session.range.focus : 0;
			heard.wasPlaced = false;
			person.playSecond();
			// A placed team starts anew: its free levels are no purchase, and its old money buys nothing.
			const isSameTeam = !heard.ended && !heard.wasPlaced;
			if (isSameTeam && countPurchases(person.state) > countPurchases(before)) {
				levelsBought += boughtLevels(before, person.state);
				recordWait();
				lastPurchase = person.second;
			}
			if (!heard.ended && isLeaving(person.state, content, options)) {
				spendSpares(person, content);
				person.send({ type: 'ascend' });
			}
		}
		if (!heard.ended) break;

		recordWait();
		buyNodes(person, content, options, (id) => {
			if (!firstBought.has(id)) firstBought.set(id, runs.length + 1);
		});
		const { previousRun, renown } = heard.ended;
		const finished = finishedCircuit(previousRun, content);
		const power = powerOf(person.state, content);
		runs.push({
			run: runs.length + 1,
			minutes: (person.second - start) / 60,
			hours: person.second / 3600,
			circuit: finished,
			climbMinutes: heard.climbedAt === null ? null : (heard.climbedAt - start) / 60,
			cupsWon: previousRun.cupsWon,
			casesBought: previousRun.casesBought,
			casesOpened: heard.casesOpened,
			levelsBought,
			longestWait: longestWait / 60,
			renown: renown.toNumber(),
			renownShare: renown.toNumber() / (finished * RENOWN_PER_CIRCUIT),
			focus: focus / (person.second - start),
			...power,
		});
	}
	return { runs, hoursToCircuit, firstBought, end: person.state };
}

/** The first run ends as soon as it can. Later ones end by themselves, unless the player leaves. */
function isLeaving(state: GameState, content: Content, { leavesAfter }: LongGamePlan): boolean {
	if (!canAscend(state, content)) return false;
	if (state.permanent.ascensions === 0) return true;
	if (!leavesAfter) return false;
	return 'cups' in leavesAfter
		? state.run.cupsWon >= leavesAfter.cups
		: state.run.tick >= leavesAfter.minutes * 60 * TICKS_PER_SECOND;
}

function boughtLevels(before: GameState, after: GameState): number {
	// Signing a recruit adds their first level.
	const signed = SEATS.filter((seat) => !before.run.recruits[seat] && after.run.recruits[seat]);
	const isFree = after.permanent.ascensions > 0;
	return countLevels(after) - countLevels(before) - (isFree ? signed.length : 0);
}

function finishedCircuit(run: RunState, content: Content): number {
	if (run.circuit > 1) return run.circuit - 1;
	return run.cupsWon >= content.cups.size ? 1 : 0;
}

/** Buys the cheapest open level again and again, until it costs too much. */
function buyNodes(
	person: { readonly state: GameState; readonly send: Send },
	content: Content,
	{ nodeLimits = {} }: LongGamePlan,
	onBought: (nodeId: string) => void,
): void {
	for (;;) {
		const { state } = person;
		let cheapest: { readonly node: TreeNode; readonly price: Num } | null = null;
		for (const node of content.tree.values()) {
			if (nodeLevel(state, node) >= (nodeLimits[node.id] ?? Infinity)) continue;
			const refusal = nodeRefusal(state, node);
			if (refusal === 'max-level' || refusal === 'locked') continue;
			const price = nodePrice(state, node);
			if (!cheapest || price.lt(cheapest.price)) cheapest = { node, price };
		}
		if (!cheapest || !person.send({ type: 'buyNode', nodeId: cheapest.node.id })) return;
		onBought(cheapest.node.id);
	}
}

/**
 * Exchanges spare copies for the weakest open slot, as the Coach does after an automatic ascension.
 * Whoever ends a run by hand has to do it alone.
 */
function spendSpares(
	person: { readonly state: GameState; readonly send: Send },
	content: Content,
): void {
	for (const rarity of RARITIES) {
		while (person.state.permanent.spares[rarity].count >= SPARES_PER_ITEM) {
			const { state } = person;
			const open = openSlots(state, content);
			const [best] = spareItems(content, rarity)
				.map((itemId) => ({ itemId, slot: content.items.get(itemId)!.slot }))
				.filter(({ slot }) => open.includes(slot))
				.sort((a, b) => slotPower(state, content, a.slot) - slotPower(state, content, b.slot));
			if (!best || !person.send({ type: 'exchangeSpares', rarity, itemId: best.itemId })) break;
		}
	}
}

/**
 * How strong a team of Legends would be, without favourite slots and traits, which change every run.
 * It grows with every case and node, while the best circuit only moves when a run goes well.
 */
export function powerOf(
	state: GameState,
	content: Content,
): Pick<RunReport, 'itemPower' | 'treePower' | 'strength'> {
	const itemPower = openSlots(state, content).reduce((power, slot) => {
		const best = state.permanent.inventory
			.filter(({ itemId }) => content.items.get(itemId)?.slot === slot)
			.map((copy) => copyPower(copy, content))
			.sort((a, b) => b - a)
			.slice(0, SEATS.length);
		const sum = best.reduce((total, one) => total + one, SEATS.length - best.length);
		return power.mul(sum / SEATS.length);
	}, num(1));
	const treePower = modifiedAmount({ ...state, run: createRunState() }, content, 'income', 1);
	return { itemPower, treePower, strength: circuitsGained(itemPower.mul(treePower)) };
}
