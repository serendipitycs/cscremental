import type { Content } from '@cscremental/content';
import {
	playLongGame,
	type LongGameOptions,
	type LongGameReport,
	type RunReport,
} from './long-game.ts';
import { PLAYERS, type Player } from './players.ts';

/** One way to play the long game, played with many seeds. */
export interface Scenario extends Omit<LongGameOptions, 'seed'> {
	readonly player: Player;
}

/** Without these nodes, somebody who never aims after the first run loses nothing. */
export const RANGE_NODES = [
	'plate-targets',
	'range-cases',
	'pair-targets',
	'runner-targets',
	'faster-focus',
] as const;

const DYNASTY = 'team-income';
const without = (ids: readonly string[]) => Object.fromEntries(ids.map((id) => [id, 0]));

/** For the limit on active play: nobody can aim better than this. */
const perfect: Player = { ...PLAYERS.expert, alwaysFullFocus: true };

/** Both also play on to Circuit 100, where the limit on active play ends. */
const hundredRuns = { until: { ascensions: 100, circuit: 100 }, hours: 150 } as const;
const toCircuit100 = { until: { circuit: 100 }, hours: 150 } as const;
/** Without Dynasty it takes far longer, so this looks no further than the design's model did. */
const toCircuit75 = { until: { circuit: 75 }, hours: 100 } as const;

export const SCENARIOS = {
	beginner: { player: PLAYERS.beginner, until: { ascensions: 100 }, hours: 150 },
	typical: { player: PLAYERS.typical, ...hundredRuns },
	expert: { player: PLAYERS.expert, ...hundredRuns },
	idle: { player: PLAYERS.idle, nodeLimits: without(RANGE_NODES), ...hundredRuns },

	fullFocus: { player: perfect, ...toCircuit100 },
	idleAllNodes: { player: PLAYERS.idle, ...toCircuit100 },

	fullFocusDynasty0: { player: perfect, nodeLimits: { [DYNASTY]: 0 }, ...toCircuit75 },
	idleDynasty0: { player: PLAYERS.idle, nodeLimits: { [DYNASTY]: 0 }, ...toCircuit75 },
	fullFocusDynasty8: { player: perfect, nodeLimits: { [DYNASTY]: 8 }, ...toCircuit75 },
	idleDynasty8: { player: PLAYERS.idle, nodeLimits: { [DYNASTY]: 8 }, ...toCircuit75 },
	fullFocusDynasty24: { player: perfect, nodeLimits: { [DYNASTY]: 24 }, ...toCircuit100 },
	idleDynasty24: { player: PLAYERS.idle, nodeLimits: { [DYNASTY]: 24 }, ...toCircuit100 },

	quitsAfter1Cup: {
		player: PLAYERS.typical,
		leavesAfter: { cups: 1 },
		until: { strength: 60 },
		hours: 50,
	},
	quitsAfter8Cups: {
		player: PLAYERS.typical,
		leavesAfter: { cups: 8 },
		until: { strength: 60 },
		hours: 50,
	},
	leavesAt30Minutes: {
		player: PLAYERS.typical,
		leavesAfter: { minutes: 30 },
		until: { strength: 100 },
		hours: 150,
	},
} as const satisfies Record<string, Scenario>;

export type ScenarioName = keyof typeof SCENARIOS;

/** One long game as plain data, so that a worker can send it and a file can hold it. */
export interface StudyGame {
	readonly scenario: ScenarioName;
	readonly seed: string;
	readonly runs: readonly (Omit<RunReport, 'itemPower' | 'treePower'> & {
		/** As powers of ten. */
		readonly itemPower: number;
		readonly treePower: number;
	})[];
	readonly hoursToCircuit: Readonly<Record<number, number>>;
	readonly firstBought: Readonly<Record<string, number>>;
}

export interface StudyJob {
	readonly scenario: ScenarioName;
	readonly seed: string;
	/** Can end the game sooner than the study does. */
	readonly change?: Partial<Pick<LongGameOptions, 'until' | 'hours'>>;
}

export function playScenario(
	content: Content,
	scenario: ScenarioName,
	seed: string,
	change: StudyJob['change'] = {},
): StudyGame {
	const { player, ...options }: Scenario = SCENARIOS[scenario];
	const report = playLongGame(content, player, { ...options, ...change, seed });
	return { scenario, seed, ...summarize(report) };
}

function summarize({ runs, hoursToCircuit, firstBought }: LongGameReport) {
	return {
		runs: runs.map((run) => ({
			...run,
			itemPower: run.itemPower.log10(),
			treePower: run.treePower.log10(),
		})),
		hoursToCircuit: Object.fromEntries(hoursToCircuit),
		firstBought: Object.fromEntries(firstBought),
	};
}
