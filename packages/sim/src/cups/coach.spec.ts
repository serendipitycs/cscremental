import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as cases from '../cases/index.ts';
import * as circuits from '../circuits/index.ts';
import type { Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { num } from '../num.ts';
import type { Rules } from '../rules.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState, PermanentState, RunState } from '../state.ts';
import { trainingPrice } from '../team/index.ts';
import { coachRules } from './coach.ts';
import { nextCup } from './index.ts';

interface Market {
	/** Case id to price. */
	cases: Record<string, number>;
	/** Circuit to the price of its source, which earns the circuit's number per level. */
	sources: Record<string, number>;
}
const market: Market = { cases: {}, sources: {} };

// Simple stand-ins, so that these tests are only about what the Coach decides. Spies work however
// the features import each other, which `vi.mock` doesn't.
beforeEach(() => {
	market.cases = {};
	market.sources = {};
	vi.spyOn(cases, 'casePrice').mockImplementation((_, __, caseId) =>
		caseId in market.cases ? num(market.cases[caseId]!) : null,
	);
	vi.spyOn(circuits, 'openSources').mockImplementation(() =>
		Object.keys(market.sources).map(Number),
	);
	vi.spyOn(circuits, 'sourcePrice').mockImplementation((_, __, circuit) =>
		num(market.sources[circuit]!),
	);
	vi.spyOn(circuits, 'sourceIncome').mockImplementation(({ run }) =>
		Object.entries(run.sourceLevels).reduce(
			(sum, [circuit, level]) => sum.add(Number(circuit) * level),
			num(0),
		),
	);
});

afterEach(() => {
	vi.restoreAllMocks();
});

interface Change {
	readonly run?: Partial<RunState>;
	readonly permanent?: Partial<PermanentState>;
	readonly session?: Partial<GameState['session']>;
}

/** The first full team with the player out and a cup running, so there is no fee to save for. */
function coached({ run, permanent, session }: Change = {}): GameState {
	const { fullTeam } = samples;
	return {
		run: { ...fullTeam.run, activeCup: { elapsedTicks: 0 }, ...run },
		permanent: { ...fullTeam.permanent, ...permanent },
		session: {
			...fullTeam.session,
			range: { ...fullTeam.session.range, ticksSinceShot: 1000 },
			...session,
		},
	};
}

/** Every command he gives in one tick. Each one succeeds unless `refuse` says otherwise. */
function watch(state: GameState, refuse: (command: Command) => boolean = () => false): Command[] {
	const commands: Command[] = [];
	const pay = (before: GameState, price: number | ReturnType<typeof num>, run = {}) => ({
		...before,
		run: { ...before.run, money: before.run.money.sub(price), ...run },
	});
	const rules: Rules = {
		content,
		emit: () => {},
		apply: (before, command) => {
			commands.push(command);
			if (refuse(command)) return 'unavailable';
			const { recruits, upgradeLevels, sourceLevels } = before.run;
			if (command.type === 'train') {
				const recruit = recruits[command.seat]!;
				const trained = { ...recruit, trainingLevel: recruit.trainingLevel + 1 };
				return pay(before, trainingPrice(before, content, command.seat)!, {
					recruits: { ...recruits, [command.seat]: trained },
				});
			}
			if (command.type === 'enterCup') {
				return pay(before, nextCup(before, content)!.fee, { activeCup: { elapsedTicks: 0 } });
			}
			if (command.type === 'buyCases') {
				const price = market.cases[command.caseId]!;
				market.cases[command.caseId] = price * 2.5;
				return pay(before, price);
			}
			if (command.type === 'buySource') {
				const level = (sourceLevels[command.circuit] ?? 0) + 1;
				return pay(before, market.sources[command.circuit]!, {
					sourceLevels: { ...sourceLevels, [command.circuit]: level },
				});
			}
			if (command.type === 'buyAimUpgrade') {
				const level = (upgradeLevels[command.aimUpgradeId] ?? 0) + 1;
				return pay(before, 0, {
					upgradeLevels: { ...upgradeLevels, [command.aimUpgradeId]: level },
				});
			}
			return before;
		},
	};
	coachRules.onTick!(state, rules);
	return commands;
}

const typesOf = (commands: readonly Command[]) => [...new Set(commands.map(({ type }) => type))];
const maxedAim = { 'hit-pay': 60, 'auto-reload': 1, 'hold-to-fire': 1 };

describe('when he works', () => {
	it('does nothing until he is unlocked, and then plays once per second', () => {
		expect(watch(coached({ permanent: { coachUnlocked: false } }))).toEqual([]);
		expect(watch(coached({ run: { tick: 36_001 } }))).toEqual([]);
		expect(watch(coached())).not.toEqual([]);
	});
});

describe('buying for the team', () => {
	it('trains whoever adds the most for the price, and stops when he should save', () => {
		const commands = watch(coached({ run: { upgradeLevels: maxedAim } }));
		// A new leader is by far the best deal.
		expect(commands[0]).toEqual({ type: 'train', seat: 'leader', levels: 1 });
		expect(typesOf(commands)).toEqual(['train']);
		expect(watch(coached({ run: { upgradeLevels: maxedAim, money: num(1e4) } }))).toEqual([]);
	});

	it('buys income sources too', () => {
		market.sources = { 5: 100 };
		const commands = watch(coached({ run: { money: num(250), upgradeLevels: maxedAim } }));
		const buy = { type: 'buySource', circuit: 5, levels: 1 };
		expect(commands).toEqual([buy, buy]);
	});

	it('still buys something when the team earns nothing', () => {
		market.sources = { 5: 100 };
		const nobody = { entry: null, support: null, rifler: null, sniper: null, leader: null };
		const run = { recruits: nobody, money: num(100), upgradeLevels: maxedAim };
		expect(watch(coached({ run }))).toEqual([{ type: 'buySource', circuit: 5, levels: 1 }]);
	});

	it('goes on with something else after a refusal', () => {
		const commands = watch(
			coached({ run: { upgradeLevels: maxedAim, money: num(1e10) } }),
			(command) => command.type === 'train' && command.seat === 'leader',
		);
		const leader = commands.filter(
			(command) => command.type === 'train' && command.seat === 'leader',
		);
		expect(leader).toHaveLength(1);
		expect(commands.length).toBeGreaterThan(1);
	});

	it('spreads a jump in money over several seconds', () => {
		const commands = watch(coached({ run: { money: num('1e60'), upgradeLevels: maxedAim } }));
		expect(commands).toHaveLength(100);
	});
});

describe('entering cups', () => {
	const between = { activeCup: null, upgradeLevels: maxedAim };

	it('enters as soon as the team can pay', () => {
		const commands = watch(coached({ run: { ...between, money: num('1.6e8') } }));
		expect(commands[0]).toEqual({ type: 'enterCup' });
	});

	it('buys nothing that would delay the cup', () => {
		const almost = { money: num('1.59e8') };
		expect(watch(coached({ run: { ...between, ...almost } }))).toEqual([]);
		expect(watch(coached({ run: { upgradeLevels: maxedAim, ...almost } }))).not.toEqual([]);
	});
});

describe('aim upgrades', () => {
	const buy = { type: 'buyAimUpgrade', aimUpgradeId: 'hit-pay' };

	it('buys them only while the player shoots, unless they cost almost nothing', () => {
		const run = { money: num(3e5), upgradeLevels: { ...maxedAim, 'hit-pay': 26 } };
		const nobody = { entry: null, support: null, rifler: null, sniper: null, leader: null };
		const alone = { ...run, recruits: nobody, player: { seat: 'leader', isIn: true } } as const;
		const { range } = samples.fullTeam.session;
		const shooting = { range: { ...range, ticksSinceShot: 0 } };
		expect(watch(coached({ run: alone, session: shooting }))).toContainEqual(buy);
		expect(watch(coached({ run: alone }))).toEqual([]);
	});

	it('gets the range ready in a new run, in the order the upgrades need', () => {
		const commands = watch(coached({ run: { upgradeLevels: {} } }));
		const ids = commands.flatMap((command) =>
			command.type === 'buyAimUpgrade' ? [command.aimUpgradeId] : [],
		);
		expect(ids).toContain('hold-to-fire');
		expect(ids.indexOf('auto-reload')).toBeLessThan(ids.indexOf('hold-to-fire'));
	});
});

it('buys cases while they cost little compared with the income', () => {
	market.cases = { box: 1e5 };
	const commands = watch(coached({ run: { upgradeLevels: maxedAim } }));
	expect(commands[0]).toEqual({ type: 'buyCases', caseId: 'box', count: 1 });
	// Affordable, but more than the team earns in 45 seconds.
	market.cases = { box: 7e8 };
	const rich = { upgradeLevels: maxedAim, money: num(1e9) };
	expect(typesOf(watch(coached({ run: rich })))).toEqual(['train']);
});
