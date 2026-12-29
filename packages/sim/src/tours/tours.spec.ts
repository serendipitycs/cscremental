import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { renownForBestRuns } from '../ascend/index.ts';
import { casePrice, caseStock, newestCase, RESTOCK_SECONDS } from '../cases/index.ts';
import { applyCommand, type Command } from '../commands.ts';
import { content as plainContent, contentFiles } from '../content.fixture.ts';
import { coachRules } from '../cups/coach.ts';
import { nextCup } from '../cups/index.ts';
import { createEngine } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { incomePerSecond, teamIncome } from '../income.ts';
import { copies, copy, equip } from '../items/items.fixture.ts';
import { num } from '../num.ts';
import { seedRng } from '../rng.ts';
import { samples } from '../samples.fixture.ts';
import { createGameState, type GameState, type PermanentState, type RunState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import type { TourState } from './state.ts';
import { tourSamples } from './samples.fixture.ts';
import { tourContent, tourFiles } from './tours.fixture.ts';

const IN_SEASON = '2027-01-20';
const BETWEEN = '2027-02-24';

interface Changes {
	readonly run?: Partial<RunState>;
	readonly permanent?: Partial<PermanentState>;
	readonly tours?: Partial<TourState>;
}

function change(state: GameState, { run, permanent, tours }: Changes): GameState {
	const next = { ...state.permanent, ...permanent };
	return {
		...state,
		run: { ...state.run, ...run },
		permanent: tours ? { ...next, tours: { ...next.tours!, ...tours } } : next,
	};
}

/** A late game whose only contract is this one. */
const waitingFor = (contractId: string, progress = 0, changes: Changes = {}) =>
	change(tourSamples.tourStart, {
		...changes,
		permanent: { latestDay: IN_SEASON, ...changes.permanent },
		tours: { contracts: [{ contractId, progress }], ...changes.tours },
	});

function apply(state: GameState, command: Command, content = tourContent) {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result;
}

function refusal(state: GameState, command: Command) {
	const result = applyCommand(state, tourContent, command);
	return result.ok ? null : result.reason;
}

/** What the rules do when another feature emits `event`. */
function react(state: GameState, event: GameEvent, content = tourContent) {
	const { rules, events, deliver } = createEngine(content);
	rules.emit(event);
	return { state: deliver(state), events: events.slice(1) };
}

const visit = (state: GameState, today: string, content = tourContent, seconds = 0) =>
	apply(state, { type: 'returnFromAway', seconds, today }, content);

const progressOf = ({ permanent }: GameState) => permanent.tours!.contracts[0]?.progress;
const contractCount = ({ permanent }: GameState) => permanent.tours?.contracts.length ?? null;
const typesOf = (events: readonly GameEvent[]) => events.map(({ type }) => type);

const cupWon: GameEvent = { type: 'cupWon', cupId: null, circuit: 74 };
const hit = (change: Partial<Extract<GameEvent, { type: 'targetHit' }>> = {}): GameEvent => ({
	type: 'targetHit',
	targetId: 1,
	zone: 'body',
	completes: null,
	pay: num(0),
	streak: 1,
	focusGain: 0,
	focus: 0,
	...change,
});

describe('opening Tours', () => {
	it('happens at the first ascension', () => {
		const ready = change(samples.readyToAscend, { permanent: { latestDay: IN_SEASON } });
		const { state } = apply(ready, { type: 'ascend' });
		expect(state.permanent.ascensions).toBe(1);
		expect(contractCount(state)).toBe(3);
	});

	it('waits for the first day when the game has never seen one', () => {
		const { state } = apply(samples.readyToAscend, { type: 'ascend' });
		expect(state.permanent.tours).toBeNull();
		expect(contractCount(visit(state, IN_SEASON).state)).toBe(3);
	});

	it('happens at once for a player who ascended before the update, also on the same day', () => {
		const old = change(samples.lateGame, { permanent: { latestDay: IN_SEASON } });
		expect(contractCount(visit(old, IN_SEASON).state)).toBe(3);
	});

	it('does nothing in the first run', () => {
		const { state } = visit(samples.fullTeam, IN_SEASON);
		expect(state.permanent.tours).toBeNull();
		expect(refusal(state, { type: 'swapContract', contractId: 'two-cups' })).toBe('locked');
		expect(refusal(state, { type: 'chooseTourItem', itemId: 'harbor-blade' })).toBe('locked');
	});

	it('changes nothing about a later ascension', () => {
		const state = change(tourSamples.tourItemChoice, { run: { tick: 60 * 60 * TICKS_PER_SECOND } });
		expect(apply(state, { type: 'ascend' }).state.permanent.tours).toEqual(state.permanent.tours);
	});
});

describe('content without a season', () => {
	const onlyContracts = buildContent({
		...contentFiles,
		...Object.fromEntries(
			Object.entries(tourFiles).filter(
				([file]) => file.startsWith('contracts/') && !/harbor|summit/.test(file),
			),
		),
	});

	it('plays exactly like content without contracts', () => {
		// A cup is about to be won, so that one second a day has something to count.
		const { ticks } = nextCup(samples.lateGame, plainContent)!;
		const start = change(samples.lateGame, { run: { activeCup: { elapsedTicks: ticks - 5 } } });
		const play = (content: typeof plainContent) => {
			let next = visit(start, IN_SEASON, content, 3600);
			const events = [...next.events];
			for (const day of ['2027-01-21', '2027-01-30']) {
				const passed = advance(next.state, content, TICKS_PER_SECOND);
				next = visit(passed.state, day, content);
				events.push(...passed.events, ...next.events);
			}
			return { state: next.state, events };
		};
		const played = play(onlyContracts);
		expect(typesOf(played.events)).toContain('cupWon');
		expect(played.state.permanent.tours).toBeNull();
		expect(played).toEqual(play(plainContent));
	});

	it('gives nothing at the first ascension either', () => {
		const ready = change(samples.readyToAscend, { permanent: { latestDay: IN_SEASON } });
		const { state } = apply(ready, { type: 'ascend' }, onlyContracts);
		expect(state.permanent.tours).toBeNull();
	});
});

describe('new days', () => {
	it('bring contracts, and a new swap', () => {
		const { state } = visit(waitingFor('two-cups'), IN_SEASON);
		expect(contractCount(state)).toBe(1);
		const used = change(state, { tours: { swapUsed: true } });
		const next = visit(used, '2027-01-21').state;
		expect(contractCount(next)).toBe(4);
		expect(next.permanent.tours!.swapUsed).toBe(false);
	});

	it('count from the last day seen, so missed days bring no more than fit', () => {
		expect(contractCount(visit(waitingFor('two-cups'), '2027-01-25').state)).toBe(6);
	});
});

describe('swapContract', () => {
	it('puts another one in its place, once a day', () => {
		const swap = (contractId: string): Command => ({ type: 'swapContract', contractId });
		const { state } = apply(tourSamples.tourStart, swap('two-cups'));
		const ids = state.permanent.tours!.contracts.map(({ contractId }) => contractId);
		expect(ids).toHaveLength(3);
		expect(ids[1]).not.toBe('two-cups');
		expect(refusal(state, swap('headshots'))).toBe('unavailable');
		expect(refusal(tourSamples.tourStart, swap('ghost'))).toBe('unknown-id');
	});
});

describe('a contract that stops at a best circuit', () => {
	const drill = { ...tourContent.contracts.get('level-10')!, id: 'drill', untilBestCircuit: 20 };
	const content = buildContent({
		...contentFiles,
		...tourFiles,
		'contracts/drill.json': drill,
	});
	const idsOf = ({ permanent }: GameState) =>
		permanent.tours!.contracts.map(({ contractId }) => contractId);
	const SEEDS = Array.from({ length: 100 }, (_, index) => `seed ${index}`);
	const at = (bestCircuit: number, seed: string, contractIds: readonly string[] = []) =>
		change(tourSamples.tourStart, {
			permanent: { bestCircuit, latestDay: IN_SEASON },
			tours: {
				rng: seedRng(seed),
				contracts: contractIds.map((contractId) => ({ contractId, progress: 1 })),
			},
		});
	const comesUp = (deal: (seed: string) => GameState) =>
		SEEDS.some((seed) => idsOf(deal(seed)).includes('drill'));
	const swap: Command = { type: 'swapContract', contractId: 'two-cups' };

	it.each<[string, (bestCircuit: number, seed: string) => GameState]>([
		['a new day', (best, seed) => visit(at(best, seed), '2027-01-22', content).state],
		['a swap', (best, seed) => apply(at(best, seed, ['two-cups']), swap, content).state],
		[
			'the place of an impossible one',
			(best, seed) => visit(at(best, seed, ['removed']), IN_SEASON, content).state,
		],
	])('comes up below it and not from there on: %s', (_, deal) => {
		expect(comesUp((seed) => deal(19, seed))).toBe(true);
		expect(comesUp((seed) => deal(20, seed))).toBe(false);
	});

	it('is not dealt at the first ascension either', () => {
		const ascend = (bestCircuit: number, seed: string) => {
			const permanent = { bestCircuit, latestDay: IN_SEASON, rng: seedRng(seed) };
			return apply(change(samples.readyToAscend, { permanent }), { type: 'ascend' }, content).state;
		};
		expect(comesUp((seed) => ascend(19, seed))).toBe(true);
		expect(comesUp((seed) => ascend(20, seed))).toBe(false);
	});

	it('stays with its progress when it already waits, and can still be finished', () => {
		const waiting = at(20, 'seed', ['drill', 'two-cups']);
		for (const day of [IN_SEASON, '2027-01-21']) {
			const { contracts } = visit(waiting, day, content).state.permanent.tours!;
			expect(contracts.slice(0, 2)).toEqual(waiting.permanent.tours!.contracts);
		}
		const trained: GameEvent = { type: 'recruitTrained', seat: 'entry', level: 10 };
		expect(react(waiting, trained, content).events).toContainEqual({
			type: 'contractFinished',
			contractId: 'drill',
		});
	});
});

describe('counting what happens', () => {
	it('counts hits in the head and hits in a row', () => {
		expect(progressOf(react(waitingFor('headshots'), hit({ zone: 'head' })).state)).toBe(1);
		expect(progressOf(react(waitingFor('headshots'), hit()).state)).toBe(0);
		expect(progressOf(react(waitingFor('streak'), hit({ streak: 7 })).state)).toBe(7);
	});

	it('counts training, whether the player or the Coach does it', () => {
		const start = waitingFor('level-30', 0, { run: { money: num('1e200') } });
		const train = { type: 'train', seat: 'entry', levels: 1 } as const;
		const { state, events } = apply(start, train);
		expect(events).toEqual([{ type: 'recruitTrained', seat: 'entry', level: 2 }]);
		expect(progressOf(state)).toBe(2);
		expect(applyCommand(change(start, { run: { money: num(0) } }), tourContent, train).ok).toBe(
			false,
		);
	});

	describe('training for time away', () => {
		const levelOf = ({ run }: GameState) => run.recruits.entry!.trainingLevel;
		const train: Command = { type: 'train', seat: 'entry', levels: 1 };

		it('counts nothing, however long the player was away', () => {
			for (const seconds of [5, 60, 2 * 60 * 60]) {
				const start = waitingFor('level-10', 3);
				const { state, events } = visit(start, IN_SEASON, tourContent, seconds);
				expect(levelOf(state)).toBe(levelOf(start));
				expect(progressOf(state)).toBe(3);
				expect(typesOf(events)).not.toContain('contractFinished');
			}
		});

		it('leaves player training to count after coming back', () => {
			const start = waitingFor('level-10');
			const { state } = visit(start, IN_SEASON, tourContent, 60);
			expect(levelOf(state)).toBe(levelOf(start));
			const once = apply(state, train).state;
			expect(levelOf(once)).toBe(levelOf(start) + 1);
			expect(progressOf(once)).toBe(2);
			const { events } = apply(once, { type: 'train', seat: 'entry', levels: 8 });
			expect(typesOf(events)).toContain('contractFinished');
		});

		it('keeps what was trained before an absence, and adds nothing while away', () => {
			const played = apply(waitingFor('level-30'), { type: 'train', seat: 'entry', levels: 19 });
			expect(progressOf(played.state)).toBe(20);
			let next = played.state;
			for (let time = 0; time < 3; time++) next = visit(next, IN_SEASON, tourContent, 10).state;
			expect(levelOf(next)).toBe(levelOf(played.state));
			expect(progressOf(next)).toBe(20);
			expect(progressOf(apply(next, train).state)).toBe(21);
		});

		it('starts over with the next team', () => {
			const { state } = visit(waitingFor('level-10'), IN_SEASON, tourContent, 60);
			const later = change(state, { run: { tick: 60 * 60 * TICKS_PER_SECOND } });
			const next = apply(later, { type: 'ascend' }).state;
			const { recruits } = later.run;
			const signed = change(next, {
				run: {
					money: num('1e100'),
					recruits: { ...recruits, entry: { ...recruits.entry!, trainingLevel: 1 } },
				},
			});
			expect(progressOf(apply(signed, train).state)).toBe(2);
		});
	});

	describe('cups', () => {
		it('counts one that is won', () => {
			const { state, events } = react(waitingFor('two-cups', 1), cupWon);
			expect(events).toContainEqual({ type: 'contractFinished', contractId: 'two-cups' });
			expect(contractCount(state)).toBe(0);
			expect(state.permanent.tours!.seasons.harbor!.marks).toBe(1);
		});

		const noItems = createGameState('empty').permanent.loadouts;
		const wearing = (contractId: string, itemId: string, slot: 'sidearm' | 'blade') =>
			equip(
				waitingFor(contractId, 0, {
					permanent: { inventory: [copy(1, itemId)], loadouts: noItems, treeLevels: {} },
				}),
				slot,
				[1],
			);
		const finishes = (state: GameState) =>
			typesOf(react(state, cupWon).events).includes('contractFinished');

		it('counts items that work, so not those in a closed slot or without a player', () => {
			expect(finishes(wearing('tour-cup-item', 'harbor-sidearm', 'sidearm'))).toBe(true);
			expect(finishes(wearing('tour-cup-item', 'blue-sidearm', 'sidearm'))).toBe(false);
			expect(finishes(wearing('tour-cup-item', 'harbor-blade', 'blade'))).toBe(false);
			expect(finishes(wearing('blue-cup', 'blue-sidearm', 'sidearm'))).toBe(true);

			const worn = wearing('tour-cup-item', 'harbor-sidearm', 'sidearm');
			const recruits = { ...worn.run.recruits, entry: null };
			expect(finishes(change(worn, { run: { recruits } }))).toBe(false);
		});
	});

	describe('income', () => {
		const start = waitingFor('income-600');

		it('counts one second per second, and more with Focus', () => {
			expect(progressOf(advance(start, tourContent, 10 * TICKS_PER_SECOND).state)).toBeCloseTo(10);
			const range = { ...start.session.range, focus: 1, ticksSinceShot: 0 };
			const focused = {
				...start,
				run: { ...start.run, player: { seat: 'sniper' as const, isIn: true } },
				session: { ...start.session, range },
			};
			const { team, focus } = incomePerSecond(focused, tourContent);
			const expected = team.add(focus).div(team).toNumber() / TICKS_PER_SECOND;
			expect(expected).toBeGreaterThan(1 / TICKS_PER_SECOND);
			expect(progressOf(advance(focused, tourContent, 1).state)).toBeCloseTo(expected, 3);
		});

		it('counts the pay for hits', () => {
			const pay = teamIncome(start, tourContent).mul(2.5);
			expect(progressOf(react(start, hit({ pay })).state)).toBeCloseTo(2.5);
		});

		it('counts nothing without a team, because there is nothing to measure it in', () => {
			const alone = change(start, { run: { recruits: samples.start.run.recruits } });
			expect(progressOf(advance(alone, tourContent, 10).state)).toBe(0);
			expect(progressOf(react(alone, hit({ pay: num(100) })).state)).toBe(0);
		});

		it('leaves out what the closed game earned', () => {
			const { state, events } = visit(start, IN_SEASON, tourContent, 2 * 60 * 60);
			expect(typesOf(events)).toContain('awayIncomePaid');
			expect(progressOf(state)).toBe(0);
		});
	});
});

describe('rewards', () => {
	/** One cup away from a Mark, with this many already. */
	const oneCupBefore = (marks: number, day = IN_SEASON) =>
		waitingFor('two-cups', 1, {
			permanent: { latestDay: day, unopenedCases: {} },
			tours: {
				seasons: { harbor: { marks, finishedWeeklies: [], weeklyProgress: 0 } },
				offSeason: { marks, weekly: null },
			},
		});
	const win = (state: GameState, content = tourContent) => react(state, cupWon, content);

	it('gives the Tour case of a tier', () => {
		const { state, events } = win(oneCupBefore(5));
		expect(state.permanent.unopenedCases).toEqual({ 'harbor-box': 1 });
		expect(events).toEqual([
			{ type: 'contractFinished', contractId: 'two-cups' },
			{ type: 'tourReward', reward: { kind: 'cases', caseId: 'harbor-box', count: 1 } },
			{ type: 'freeCase', caseId: 'harbor-box', count: 1, reason: 'tour' },
		]);
		expect(state.run.casesBought).toBe(oneCupBefore(5).run.casesBought);
	});

	it('gives Renown for as many full runs at the best circuit', () => {
		const start = oneCupBefore(14);
		const { state } = win(start);
		expect(renownForBestRuns(start, 1).toNumber()).toBe(950);
		expect(state.permanent.renown.sub(start.permanent.renown).toNumber()).toBe(950);
	});

	it('gives a cosmetic without changing anything else', () => {
		const { state, events } = win(oneCupBefore(2));
		expect(typesOf(events)).toEqual(['contractFinished', 'tourReward']);
		expect({ ...state.permanent, tours: null }).toEqual({
			...oneCupBefore(2).permanent,
			tours: null,
		});
	});

	it('gives the newest normal case between seasons, also while no team is signed', () => {
		const late = { ...(contentFiles['cases/box.json'] as object), id: 'late' };
		const content = buildContent({
			...contentFiles,
			...tourFiles,
			'cases/late.json': { ...late, opensAfterCupId: 'championship' },
		});
		const start = change(oneCupBefore(5, BETWEEN), {
			run: { recruits: samples.start.run.recruits },
		});
		expect(newestCase(start, content)).toBeNull();
		expect(win(start, content).state.permanent.unopenedCases).toEqual({ late: 1 });
	});
});

describe('chooseTourItem', () => {
	const choose = (itemId: string): Command => ({ type: 'chooseTourItem', itemId });

	it('comes with its tier, and gives one item of that season and rarity', () => {
		const before = waitingFor('two-cups', 1, {
			tours: { seasons: { harbor: { marks: 29, finishedWeeklies: [], weeklyProgress: 0 } } },
		});
		const { state } = react(before, cupWon);
		expect(state.permanent.tours!.itemChoices).toEqual([{ seasonId: 'harbor', rarity: 'pink' }]);

		for (const itemId of ['harbor-sidearm', 'summit-gloves', 'pink-gloves']) {
			expect(refusal(state, choose(itemId))).toBe('unavailable');
		}
		expect(refusal(state, choose('ghost'))).toBe('unknown-id');

		const result = apply(state, choose('harbor-gloves'));
		const added = result.state.permanent.inventory.at(-1)!;
		expect(added).toMatchObject({
			id: state.permanent.nextCopyId,
			itemId: 'harbor-gloves',
			stars: 1,
			origin: { kind: 'tour', seasonId: 'harbor' },
		});
		expect(result.events).toEqual([{ type: 'tourItemChosen', copy: added }]);
		expect(result.state.permanent.tours!.itemChoices).toEqual([]);
		expect(refusal(result.state, choose('harbor-gloves'))).toBe('unavailable');
	});

	it('works after the season, and never changes what cases drop', () => {
		const { state } = visit(tourSamples.tourItemChoice, BETWEEN);
		const next = apply(state, choose('harbor-gloves')).state.permanent;
		expect(next.rng).toEqual(state.permanent.rng);
		expect(next.tours!.rng).not.toEqual(state.permanent.tours!.rng);
	});

	it('uses up one choice at a time', () => {
		const choice = { seasonId: 'harbor', rarity: 'pink' } as const;
		const state = change(tourSamples.tourItemChoice, { tours: { itemChoices: [choice, choice] } });
		expect(apply(state, choose('harbor-gloves')).state.permanent.tours!.itemChoices).toEqual([
			choice,
		]);
	});
});

describe('Tour cases in the shop', () => {
	const state = change(tourSamples.tourStart, {
		run: { money: num('1e200'), tick: 2 * 60 * 60 * TICKS_PER_SECOND },
	});
	const on = (latestDay: string) => change(state, { permanent: { latestDay } });
	const isSold = (at: GameState, caseId = 'harbor-box') =>
		casePrice(at, tourContent, caseId) !== null;
	const buy = (caseId: string): Command => ({ type: 'buyCases', caseId, count: 1 });

	it('are only sold during their season', () => {
		const days = ['2027-01-10', '2027-01-11', '2027-02-21', '2027-02-22', '2027-03-01'];
		expect(days.map((day) => isSold(on(day)))).toEqual([false, true, true, false, false]);
		expect(isSold(on('2027-03-01'), 'summit-box')).toBe(true);
		expect(days.every((day) => isSold(on(day), 'box'))).toBe(true);
		expect(refusal(on(BETWEEN), buy('harbor-box'))).toBe('locked');
	});

	it('need open Tours and a full team', () => {
		expect(isSold(change(state, { permanent: { tours: null } }))).toBe(false);
		const recruits = { ...state.run.recruits, leader: null };
		expect(isSold(change(state, { run: { recruits } }))).toBe(false);
		const firstRun = change(samples.readyToAscend, { permanent: { latestDay: IN_SEASON } });
		expect(isSold(firstRun)).toBe(false);
	});

	it('share the rising price with normal ones', () => {
		const price = (at: GameState, caseId: string) => casePrice(at, tourContent, caseId)!;
		expect(price(state, 'harbor-box').div(price(state, 'box')).toNumber()).toBeCloseTo(1);
		const next = apply(state, buy('harbor-box')).state;
		expect(next.run.casesBought).toBe(state.run.casesBought + 1);
		expect(price(next, 'box').div(price(state, 'box')).toNumber()).toBeCloseTo(1.6);
	});

	it('can be opened after the season', () => {
		const later = change(on(BETWEEN), { permanent: { unopenedCases: { 'harbor-box': 1 } } });
		const { state: opened } = apply(later, { type: 'openCases', caseId: 'harbor-box', count: 1 });
		expect(opened.permanent.unopenedCases).toEqual({ 'harbor-box': 0 });
	});

	it('are never the free case for a new best circuit', () => {
		const won: GameEvent = { type: 'circuitWon', circuit: 96, isNewBest: true, newCircuits: 1 };
		const { events } = react(state, won);
		const free = events.filter(({ type }) => type === 'freeCase');
		expect(free).toContainEqual({
			type: 'freeCase',
			caseId: 'box',
			count: 1,
			reason: 'newBestCircuit',
		});
		expect(free.every((event) => event.type === 'freeCase' && event.caseId === 'box')).toBe(true);
	});

	it('are left to the player, even when they cost less', () => {
		const priced = (file: unknown, feeShare: number) => ({
			...(file as object),
			laterRuns: { feeShare, priceGrowth: 1.6 },
		});
		const cheap = buildContent({
			...contentFiles,
			...tourFiles,
			'cases/box.json': priced(contentFiles['cases/box.json'], 1e-8),
			'cases/harbor-box.json': priced(tourFiles['cases/harbor-box.json'], 1e-9),
		});
		const bought: string[] = [];
		const { rules } = createEngine(cheap);
		const start = { ...state, run: { ...state.run, tick: 3600 * TICKS_PER_SECOND } };
		coachRules.onTick!(start, {
			...rules,
			apply: (before, command) => {
				if (command.type === 'buyCases') bought.push(command.caseId);
				return rules.apply(before, command);
			},
		});
		expect(bought).toEqual([]);
	});
});

describe('the stock the player has to buy from', () => {
	const DELIVERED = 3;
	/** Rich enough for every case, and with none bought yet. */
	const shop = (latestDay: string, changes: Changes = {}) =>
		change(tourSamples.tourStart, {
			run: {
				tick: DELIVERED * RESTOCK_SECONDS * TICKS_PER_SECOND,
				casesBought: 0,
				money: num('1e150'),
				...changes.run,
			},
			permanent: { latestDay, ...changes.permanent },
		});
	const play = (state: GameState) => advance(state, tourContent, TICKS_PER_SECOND).state;
	/** Skips the time until one more case has arrived. */
	const restock = (state: GameState) =>
		change(state, { run: { tick: state.run.tick + RESTOCK_SECONDS * TICKS_PER_SECOND } });

	it('stays until the player buys, whether or not a season is running', () => {
		const days = ['2027-01-10', '2027-01-11', '2027-02-21', BETWEEN, '2027-03-01'];
		expect(days.map((day) => caseStock(shop(day)))).toEqual([3, 3, 3, 3, 3]);
		expect(play(shop(IN_SEASON)).run.casesBought).toBe(0);
	});

	it('drops by one when the player buys a case, and grows again after restock', () => {
		const start = shop(IN_SEASON);
		const { state } = apply(start, { type: 'buyCases', caseId: 'harbor-box', count: 1 });
		expect(state.permanent.unopenedCases['harbor-box']).toBe(1);
		expect(caseStock(state)).toBe(2);
		const later = restock(state);
		expect(caseStock(later)).toBe(3);
		expect(later.run.casesBought).toBe(state.run.casesBought);
	});

	it('does not spend itself, however long the run goes on', () => {
		let during = shop(IN_SEASON);
		let between = shop(BETWEEN);
		for (let count = DELIVERED; count <= DELIVERED + 3; count++) {
			expect(between.run.casesBought).toBe(0);
			expect(during.run.casesBought).toBe(0);
			expect(caseStock(during)).toBe(count);
			expect(caseStock(between)).toBe(count);
			during = restock(during);
			between = restock(between);
		}
	});

	it('is still there after time away, also when the season began or ended meanwhile', () => {
		const comeBack = (from: string, today: string) =>
			caseStock(visit(shop(from), today, tourContent, 8 * 60 * 60).state);
		expect(comeBack(IN_SEASON, IN_SEASON)).toBe(3);
		expect(comeBack('2027-01-10', '2027-01-11')).toBe(3);
		expect(comeBack('2027-02-21', '2027-02-22')).toBe(3);
	});

	it('is not kept in the first run, which has no limit', () => {
		const first = change(samples.readyToAscend, {
			run: { money: num('1e12') },
			permanent: { latestDay: IN_SEASON },
		});
		const plain = advance(first, plainContent, TICKS_PER_SECOND).state;
		expect(play(first).run).toEqual(plain.run);
		expect(plain.run.casesBought).toBe(first.run.casesBought);
	});
});

describe('items from a Tour', () => {
	const blades = [copy(1, 'harbor-blade'), ...copies(2, 'purple-blade', [0.2, 0.3])];
	const owning = (latestDay: string, inventory = blades) => {
		const { loadouts } = createGameState('empty').permanent;
		return change(tourSamples.tourStart, { permanent: { latestDay, inventory, loadouts } });
	};
	const combine = (...copyIds: [number, number, number]): Command => ({
		type: 'combineCopies',
		copyIds,
	});

	it('can gain stars from normal copies once their season is over', () => {
		const { state } = apply(owning(BETWEEN), combine(1, 2, 3));
		expect(state.permanent.inventory).toEqual([copy(1, 'harbor-blade', { stars: 2, wear: 0.2 })]);
		expect(refusal(owning(IN_SEASON), combine(1, 2, 3))).toBe('unavailable');
	});

	it('are never used up for a normal one, and need the same slot, rarity and stars', () => {
		expect(refusal(owning(BETWEEN), combine(2, 1, 3))).toBe('unavailable');
		for (const other of [
			copy(3, 'purple-gloves'),
			copy(3, 'pink-blade'),
			copy(3, 'purple-blade', { stars: 2 }),
			copy(3, 'summit-blade'),
		]) {
			const inventory = [...blades.slice(0, 2), other];
			expect(refusal(owning(BETWEEN, inventory), combine(1, 2, 3))).toBe('unavailable');
		}
	});

	it('never go to the spare copies, which only pay for normal items', () => {
		const golds = copies(11, 'gold-sidearm', [0, 0, 0, 0, 0], 5);
		const start = owning(IN_SEASON, [...golds, copy(1, 'harbor-sidearm'), copy(2, 'blue-sidearm')]);
		const { inventory } = react(start, { type: 'casesOpened', caseId: 'box', copies: [] }).state
			.permanent;
		expect(inventory.map(({ id }) => id)).toContain(1);
		expect(inventory.map(({ id }) => id)).not.toContain(2);
	});
});
