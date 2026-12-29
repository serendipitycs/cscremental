import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as cases from '../cases/index.ts';
import * as circuits from '../circuits/index.ts';
import { applyCommand, type Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { num } from '../num.ts';
import { aimUpgradePrice } from '../range/index.ts';
import type { Rules } from '../rules.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState, PermanentState, RunState } from '../state.ts';
import { trainingPrice } from '../team/index.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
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
				return pay(before, price, { casesBought: before.run.casesBought + command.count });
			}
			if (command.type === 'buySource') {
				const level = (sourceLevels[command.circuit] ?? 0) + 1;
				return pay(before, market.sources[command.circuit]!, {
					sourceLevels: { ...sourceLevels, [command.circuit]: level },
				});
			}
			if (command.type === 'buyAimUpgrade') {
				const level = (upgradeLevels[command.aimUpgradeId] ?? 0) + 1;
				const upgrade = content.aimUpgrades.get(command.aimUpgradeId)!;
				return pay(before, aimUpgradePrice(before, upgrade), {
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
const maxedAim = {
	'hit-pay': 60,
	'auto-reload': 1,
	'hold-to-fire': 1,
	'extra-targets': 4,
	'forgiving-hitbox': 3,
};

describe('when he works', () => {
	it('does nothing until he is unlocked, and then plays once per second', () => {
		expect(watch(coached({ permanent: { coachUnlocked: false } }))).toEqual([]);
		expect(watch(coached({ run: { tick: 36_001 } }))).toEqual([]);
		expect(watch(coached())).not.toEqual([]);
	});

	it('does nothing while the toggle is off', () => {
		expect(watch(coached({ permanent: { coachEnabled: false } }))).toEqual([]);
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
	const nobody = { entry: null, support: null, rifler: null, sniper: null, leader: null };
	const isIn = { seat: 'leader', isIn: true } as const;

	/** `focus` is how full the bar is. */
	const shooting = (run: Partial<RunState>, focus: number): GameState => {
		const { range } = samples.fullTeam.session;
		const session = { range: { ...range, ticksSinceShot: 0, focus } };
		return coached({ run: { player: isIn, ...run }, session });
	};
	/** A new run, while the player still chooses recruits. */
	const early = (hitPay: number) =>
		shooting(
			{ recruits: nobody, cupsWon: 0, upgradeLevels: { ...maxedAim, 'hit-pay': hitPay } },
			0,
		);
	/** A well trained team, whose Focus income is far above what the hits are worth. */
	const late = (hitPay: number, focus = 1) =>
		shooting({ money: num(1e11), upgradeLevels: { ...maxedAim, 'hit-pay': hitPay } }, focus);

	/** What the hits of one minute really pay, with two body hits per second. */
	const playMinute = (start: GameState) => {
		let state: GameState = { ...start, permanent: { ...start.permanent, coachUnlocked: false } };
		let paid = num(0);
		for (let tick = 0; tick < 60 * TICKS_PER_SECOND; tick++) {
			state = advance(state, content, 1).state;
			const target = state.session.range.targets[0];
			if (!target || tick % 5 !== 0) continue;
			const shot = applyCommand(state, content, { type: 'shoot', aim: target.body });
			if (!shot.ok) throw new Error(shot.reason);
			state = shot.state;
			for (const event of shot.events) {
				if (event.type === 'targetHit') paid = paid.add(event.pay);
			}
		}
		return paid.toNumber();
	};

	it('buys them early in a run, when better hits really pay more', () => {
		expect(playMinute(early(11))).toBeGreaterThan(playMinute(early(10)) * 1.3);
		expect(watch(early(10))).toContainEqual(buy);
	});

	it('leaves them late in a run, when hits pay nothing', () => {
		expect(playMinute(late(36))).toBe(0);
		expect(playMinute(late(37))).toBe(0);
		const commands = watch(late(36));
		expect(commands).not.toContainEqual(buy);
		expect(typesOf(commands)).toEqual(['train']);
	});

	it('leaves them even when they are cheap or the Focus bar is still low', () => {
		expect(watch(late(0))).not.toContainEqual(buy);
		expect(watch(late(36, 0))).not.toContainEqual(buy);
	});

	it('leaves them while nobody shoots', () => {
		const run = { recruits: nobody, player: isIn, upgradeLevels: { ...maxedAim, 'hit-pay': 10 } };
		expect(watch(coached({ run }))).toEqual([]);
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

it('buys only the cases in stock in a later run', () => {
	market.cases = { box: 1e5 };
	const bought = (seconds: number, casesBought: number) => {
		const run = { upgradeLevels: maxedAim, tick: seconds * TICKS_PER_SECOND, casesBought };
		const commands = watch(coached({ run, permanent: { ascensions: 1 } }));
		return commands.filter(({ type }) => type === 'buyCases').length;
	};
	const { RESTOCK_SECONDS } = cases;
	expect(bought(RESTOCK_SECONDS * 5 - 1, 4)).toBe(0);
	expect(bought(RESTOCK_SECONDS * 5, 4)).toBe(1);
});
