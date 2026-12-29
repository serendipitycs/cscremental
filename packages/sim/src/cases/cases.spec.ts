import { buildContent, RARITIES, SLOTS, type Content } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content, contentFiles } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { num, type Num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import { createGameState, type GameState, type OwnedCopy } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { casePrice, dropChances, rangeCaseShare } from './index.ts';

interface Changes {
	readonly run?: Partial<GameState['run']>;
	readonly permanent?: Partial<GameState['permanent']>;
	readonly focus?: number;
}

function change(state: GameState, { run, permanent, focus }: Changes): GameState {
	const range = { ...state.session.range, focus: focus ?? state.session.range.focus };
	return {
		run: { ...state.run, ...run },
		permanent: { ...state.permanent, ...permanent },
		session: { ...state.session, range },
	};
}

const fresh = createGameState('cases');
/** The Duo Cup is won, so the first case is on sale. */
const firstRun = change(fresh, { run: { cupsWon: 1, money: num('1e12') } });
/** Played for two hours, so the shop has more in stock than these tests buy. */
const laterRun = change(fresh, {
	run: {
		tick: 2 * 60 * 60 * TICKS_PER_SECOND,
		money: num('1e60'),
		startCircuit: 26,
		circuit: 30,
		recruits: samples.lateGame.run.recruits,
		squad: {
			recruits: samples.newTeam.run.offers.entry,
			job: 'prizeMoney',
		},
	},
	permanent: { ascensions: 5, bestCircuit: 31 },
});

const buy = (count: number, caseId = 'box'): Command => ({ type: 'buyCases', caseId, count });
const open = (count: number, caseId = 'box'): Command => ({ type: 'openCases', caseId, count });

function mustApply(state: GameState, command: Command, using = content) {
	const result = applyCommand(state, using, command);
	if (!result.ok) throw new Error(result.reason);
	return result;
}

/** Like `mustApply`, but before other features react, because items combine new copies at once. */
function drop(state: GameState, count: number, using = content) {
	const { rules, events } = createEngine(using);
	const next = rules.apply(state, open(count));
	if (typeof next === 'string') throw new Error(next);
	return { state: next, events };
}

function reasonOf(state: GameState, command: Command) {
	const result = applyCommand(state, content, command);
	return result.ok ? null : result.reason;
}

/** What the rules do when another feature emits `event`. */
function react(state: GameState, event: GameEvent, using = content) {
	const { rules, events, deliver } = createEngine(using);
	rules.emit(event);
	const next = deliver(state);
	return { state: next, events: events.slice(1) };
}

/** Amounts may differ in the last digits between machines. */
function expectAmount(amount: Num | null, expected: number | string) {
	expect(amount).not.toBeNull();
	expect(amount!.div(expected).toNumber()).toBeCloseTo(1, 9);
}

const withTree = (nodes: Record<string, unknown>) =>
	buildContent({
		...contentFiles,
		...Object.fromEntries(
			Object.entries(nodes).map(([id, node]) => [
				`tree/${id}.json`,
				{
					id,
					name: id,
					description: id,
					branch: 'vault',
					cost: '1',
					requires: [],
					...(node as object),
				},
			]),
		),
	});

describe('case prices', () => {
	it('go on sale with their cup in the first run, and with a full team later', () => {
		expect(casePrice(fresh, content, 'box')).toBeNull();
		expect(reasonOf(change(fresh, { run: { money: num('1e12') } }), buy(1))).toBe('locked');
		expect(casePrice(firstRun, content, 'box')).not.toBeNull();
		const { recruits } = laterRun.run;
		const later = change(fresh, { run: { recruits }, permanent: { ascensions: 1 } });
		expect(casePrice(later, content, 'box')).not.toBeNull();
		// Not placed yet, so the price would be far too low for what each hit pays.
		const incomplete = change(later, { run: { recruits: { ...recruits, leader: null } } });
		expect(casePrice(incomplete, content, 'box')).toBeNull();
		expect(casePrice(firstRun, content, 'ghost')).toBeNull();
	});

	it('rise 2.5 times with each case bought in the first run', () => {
		expectAmount(casePrice(firstRun, content, 'box'), 6e4);
		const { state } = mustApply(firstRun, buy(1));
		expectAmount(casePrice(state, content, 'box'), 1.5e5);
		expectAmount(casePrice(state, content, 'box', 2), 1.5e5 + 3.75e5);
	});

	it('follow the entry fee of the start circuit and rise 1.6 times in later runs', () => {
		const atStart = (startCircuit: number, casesBought = 0) =>
			casePrice(change(laterRun, { run: { startCircuit, casesBought } }), content, 'box');
		expectAmount(atStart(1), 2.1e9 * 0.0005);
		expectAmount(atStart(2), 2.1e9 * 16 * 0.0005);
		expectAmount(atStart(2, 2), 2.1e9 * 16 * 0.0005 * 1.6 ** 2);
		// Beyond the range of a JavaScript number.
		expect(atStart(301)!.exponent).toBe(367);
	});

	it('are the same for several at once as for one at a time', () => {
		// Little enough money that the last digits still show what was spent.
		const later = change(laterRun, { run: { money: num('1e38') } });
		for (const start of [firstRun, later]) {
			const together = mustApply(start, buy(5)).state;
			let single = start;
			for (let count = 0; count < 5; count++) single = mustApply(single, buy(1)).state;
			expect(single.run.casesBought).toBe(5);
			expect(together.run.casesBought).toBe(5);
			expect(together.permanent.unopenedCases).toEqual({ box: 5 });
			const spent = start.run.money.sub(together.run.money);
			expectAmount(start.run.money.sub(single.run.money), spent.toString());
		}
	});

	it('refuse a purchase the player cannot pay in full, and counts that make no sense', () => {
		const poor = change(firstRun, { run: { money: num(2e5) } });
		expect(reasonOf(poor, buy(1))).toBeNull();
		expect(reasonOf(poor, buy(2))).toBe('too-expensive');
		for (const count of [0, -1, 1.5, NaN, Infinity]) {
			expect(reasonOf(firstRun, buy(count))).toBe('unavailable');
		}
		expect(reasonOf(firstRun, buy(1, 'ghost'))).toBe('unknown-id');
	});
});

describe('opening cases', () => {
	it('turns waiting cases into 1-star copies that know their case', () => {
		const start = change(fresh, { permanent: { unopenedCases: { box: 2 } } });
		const { state, events } = mustApply(start, open(1));
		expect(state.permanent.unopenedCases).toEqual({ box: 1 });
		expect(state.permanent.inventory).toEqual([
			expect.objectContaining({ id: 1, stars: 1, origin: { kind: 'case', caseId: 'box' } }),
		]);
		expect(events).toEqual([
			{ type: 'casesOpened', caseId: 'box', copies: state.permanent.inventory },
		]);
	});

	it('needs waiting cases, and the unlock for more than one at a time', () => {
		const start = change(fresh, { permanent: { unopenedCases: { box: 3 } } });
		expect(reasonOf(fresh, open(1))).toBe('unavailable');
		expect(reasonOf(start, open(2))).toBe('locked');
		expect(reasonOf(start, open(0))).toBe('unavailable');
		expect(reasonOf(start, open(1, 'ghost'))).toBe('unknown-id');
		const unlocked = change(start, { permanent: { treeLevels: { 'bulk-opening': 1 } } });
		expect(reasonOf(unlocked, open(3))).toBeNull();
		expect(reasonOf(unlocked, open(4))).toBe('unavailable');
	});

	it('gives the same drops in bulk as one at a time, in one event', () => {
		const start = samples.lateGame;
		const bulk = drop(start, 14);
		let single = start;
		for (let count = 0; count < 14; count++) single = drop(single, 1).state;
		expect(bulk.state.permanent).toEqual(single.permanent);
		expect(bulk.events).toHaveLength(1);
		expect(bulk.events[0]).toMatchObject({
			copies: bulk.state.permanent.inventory.slice(-14),
		});
	});
});

describe('the Coach', () => {
	const box = contentFiles['cases/box.json'] as object;
	const twoCases = buildContent({
		...contentFiles,
		'cases/crate.json': { ...box, id: 'crate' },
	});
	const waiting = change(fresh, {
		permanent: {
			ascensions: 3,
			unopenedCases: { box: 3, crate: 2, removed: 4 },
			coachUnlocked: true,
			coachEnabled: true,
		},
	});

	it('opens every waiting case after ascending automatically, without the unlock', () => {
		const { state, events } = react(waiting, { type: 'autoAscended' }, twoCases);
		expect(state.permanent.unopenedCases).toEqual({ box: 0, crate: 0, removed: 4 });
		const { inventory } = state.permanent;
		expect(inventory).toHaveLength(5);
		expect(events).toEqual([
			{ type: 'casesOpened', caseId: 'box', copies: inventory.slice(0, 3) },
			{ type: 'casesOpened', caseId: 'crate', copies: inventory.slice(3) },
		]);
	});

	it('leaves them to the player after any other ascension, and does nothing without cases', () => {
		const ascended: GameEvent = { type: 'ascended', previousRun: waiting.run, renown: num(10) };
		expect(react(waiting, ascended, twoCases).state.permanent.unopenedCases).toEqual(
			waiting.permanent.unopenedCases,
		);
		expect(react(fresh, { type: 'autoAscended' }).events).toEqual([]);
	});
});

describe('drops', () => {
	/** Opens through the real command, in batches so that the inventory stays short. */
	function openMany(total: number, using: Content, treeLevels = {}): OwnedCopy[] {
		const batch = 1000;
		const copies: OwnedCopy[] = [];
		let state = change(fresh, { permanent: { treeLevels: { 'bulk-opening': 1, ...treeLevels } } });
		while (copies.length < total) {
			state = change(state, { permanent: { inventory: [], unopenedCases: { box: batch } } });
			state = drop(state, batch, using).state;
			copies.push(...state.permanent.inventory);
		}
		return copies;
	}

	/** Sum of squared differences from the expected counts, each divided by the expected count. */
	function chiSquare(counts: readonly number[], chances: readonly number[], total: number) {
		return counts.reduce(
			(sum, count, index) =>
				sum + (count - total * chances[index]!) ** 2 / (total * chances[index]!),
			0,
		);
	}

	const DESIGN_ODDS = [0.75, 0.19, 0.047, 0.011, 0.002];
	const TOTAL = 200_000;
	const copies = openMany(TOTAL, content);
	const rarityOf = ({ itemId }: OwnedCopy) => content.items.get(itemId)!.rarity;

	it('match the odds of the design over many cases', () => {
		const counts = RARITIES.map(
			(rarity) => copies.filter((copy) => rarityOf(copy) === rarity).length,
		);
		// Four standard deviations, so about ±80 of the 400 golds.
		counts.forEach((count, index) => {
			const chance = DESIGN_ODDS[index]!;
			const deviation = Math.sqrt(TOTAL * chance * (1 - chance));
			expect(Math.abs(count - TOTAL * chance)).toBeLessThan(4 * deviation);
		});
		// 0.1% of fair generators exceed this with 5 groups.
		expect(chiSquare(counts, DESIGN_ODDS, TOTAL)).toBeLessThan(18.5);
	});

	it('spread evenly over the slots of each rarity', () => {
		const ids = RARITIES.flatMap((rarity) => SLOTS.map((slot) => `${rarity}-${slot}`));
		const counts = ids.map((id) => copies.filter(({ itemId }) => itemId === id).length);
		const chances = DESIGN_ODDS.flatMap((chance) => SLOTS.map(() => chance / SLOTS.length));
		// 0.1% of fair generators exceed this with 25 groups.
		expect(chiSquare(counts, chances, TOTAL)).toBeLessThan(51.2);
	});

	it('get a wear in each band as often as designed, whatever the rarity', () => {
		const bands = [0, 0.05, 0.2, 0.5, 0.8, 1];
		const chances = [0.05, 0.15, 0.3, 0.3, 0.2];
		for (const group of [copies, copies.filter((copy) => rarityOf(copy) !== 'blue')]) {
			const counts = chances.map(
				(_, band) =>
					group.filter(({ wear }) => wear >= bands[band]! && wear < bands[band + 1]!).length,
			);
			expect(counts.reduce((sum, count) => sum + count)).toBe(group.length);
			expect(chiSquare(counts, chances, group.length)).toBeLessThan(18.5);
		}
	});

	const lucky = withTree({
		luck: {
			repeat: { costGrowth: 2 },
			modifiers: [{ stat: 'caseLuck', op: 'multiply', value: '1.5' }],
		},
	});
	const chancesWithLuck = (level: number) => {
		const state = change(fresh, { permanent: { treeLevels: { luck: level } } });
		const chances = dropChances(state, lucky, lucky.cases.get('box')!);
		return RARITIES.map((rarity) =>
			chances
				.filter(({ itemId }) => lucky.items.get(itemId)!.rarity === rarity)
				.reduce((sum, { chance }) => sum + chance, 0),
		);
	};

	it('show the odds they are rolled with, and luck multiplies those of the rarer items', () => {
		const expectOdds = (actual: number[], expected: number[]) =>
			expected.forEach((chance, index) => expect(actual[index]).toBeCloseTo(chance, 10));
		expectOdds(chancesWithLuck(0), DESIGN_ODDS);
		expectOdds(chancesWithLuck(1), [0.625, 0.285, 0.0705, 0.0165, 0.003]);
		// Past ×4 there is no blue left to give up.
		expectOdds(chancesWithLuck(9), [0, 0.76, 0.188, 0.044, 0.008]);

		const total = 50_000;
		const drops = openMany(total, lucky, { luck: 1 });
		const counts = RARITIES.map(
			(rarity) => drops.filter((copy) => rarityOf(copy) === rarity).length,
		);
		expect(chiSquare(counts, chancesWithLuck(1), total)).toBeLessThan(18.5);
	});
});

describe('free cases', () => {
	const duoCup: GameEvent = { type: 'cupWon', cupId: 'duo-cup', circuit: 1 };

	it('come with a cup that has one as its reward, and leave the price alone', () => {
		const { state, events } = react(firstRun, duoCup);
		expect(state.permanent.unopenedCases).toEqual({ box: 1 });
		expect(events).toEqual([{ type: 'freeCase', caseId: 'box', count: 1, reason: 'cup' }]);
		expect(state.run.casesBought).toBe(0);
		expectAmount(casePrice(state, content, 'box'), 6e4);

		for (const cupId of ['trio-cup', 'ghost', null]) {
			expect(react(firstRun, { ...duoCup, cupId }).events).toEqual([]);
		}
	});

	it('come with each new best circuit, from the case that opened last', () => {
		const box = contentFiles['cases/box.json'] as object;
		const more = buildContent({
			...contentFiles,
			'cases/a-starter.json': { ...box, id: 'a-starter', opensAfterCupId: undefined },
			'cases/late.json': { ...box, id: 'late', opensAfterCupId: 'championship' },
		});
		const won = (newCircuits: number): GameEvent => ({
			type: 'circuitWon',
			circuit: 32,
			isNewBest: newCircuits > 0,
			newCircuits,
		});
		expect(react(laterRun, won(1)).state.permanent.unopenedCases).toEqual({ box: 1 });
		expect(react(laterRun, won(0)).events).toEqual([]);
		// The team skipped 12 circuits on the way to this one, and all are new.
		const skipped = react(laterRun, won(13));
		expect(skipped.state.permanent.unopenedCases).toEqual({ box: 13 });
		expect(skipped.events).toEqual([
			{ type: 'freeCase', caseId: 'box', count: 13, reason: 'newBestCircuit' },
		]);
		expect(react(firstRun, won(1), more).state.permanent.unopenedCases).toEqual({ box: 1 });
		expect(react(laterRun, won(1), more).state.permanent.unopenedCases).toEqual({ late: 1 });
	});
});

describe('extra cases from aiming', () => {
	const maxed = { ...laterRun.permanent, treeLevels: { 'range-cases': 5 } };

	it('follow the Focus bar up to 20%, or 30% with the tree, after the first ascension', () => {
		const shareOf = (state: GameState, focus: number) =>
			rangeCaseShare(change(state, { focus }), content);
		expect(shareOf(firstRun, 1)).toBe(0);
		expect(shareOf(laterRun, 0)).toBe(0);
		expect(shareOf(laterRun, 0.5)).toBeCloseTo(0.1);
		expect(shareOf(laterRun, 1)).toBeCloseTo(0.2);
		expect(shareOf(change(laterRun, { permanent: maxed }), 1)).toBeCloseTo(0.3);
		const benched = change(laterRun, { run: { player: { seat: 'leader', isIn: false } } });
		expect(shareOf(benched, 1)).toBe(0);
	});

	it('never go above the limit, whatever a save says about the tree', () => {
		const state = change(laterRun, { permanent: { treeLevels: { 'range-cases': 99 } }, focus: 1 });
		expect(rangeCaseShare(state, content)).toBe(0.3);
	});

	it('add up over purchases and carry the rest over', () => {
		let state = change(laterRun, { permanent: maxed, focus: 1 });
		const extra: GameEvent[] = [];
		for (let count = 0; count < 40; count++) {
			const result = mustApply(state, buy(1));
			state = result.state;
			extra.push(...result.events);
		}
		const { unopenedCases, rangeCaseProgress } = state.permanent;
		expect(unopenedCases.box! + rangeCaseProgress).toBeCloseTo(40 * 1.3);
		expect(extra).toHaveLength(unopenedCases.box! - 40);
		expect(extra[0]).toEqual({ type: 'freeCase', caseId: 'box', count: 1, reason: 'range' });
		expect(state.run.casesBought).toBe(40);
	});

	it('count free cases too, but not themselves', () => {
		const start = change(laterRun, { permanent: { rangeCaseProgress: 0.9 }, focus: 1 });
		const { state, events } = react(start, {
			type: 'circuitWon',
			circuit: 32,
			isNewBest: true,
			newCircuits: 1,
		});
		expect(state.permanent.unopenedCases).toEqual({ box: 2 });
		expect(state.permanent.rangeCaseProgress).toBeCloseTo(0.1);
		expect(events).toEqual([
			{ type: 'freeCase', caseId: 'box', count: 1, reason: 'newBestCircuit' },
			{ type: 'freeCase', caseId: 'box', count: 1, reason: 'range' },
		]);
	});
});
