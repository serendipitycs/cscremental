import { SCENARIOS, type ScenarioName, type StudyGame } from './study.ts';
import { table } from './report.ts';

type StudyRun = StudyGame['runs'][number];

/** Where the limit on active play is measured, as in the design. */
const CIRCUITS = [60, 75, 90, 100] as const;
const RUNS = [1, 2, 3, 5, 10, 20, 50, 100] as const;
/** From here on, runs should all feel alike. */
export const LATER_RUNS_FROM = 5;

/** An active player and the idle one they are compared with. */
const COMPARISONS = [
	['typical', 'idle'],
	['expert', 'idle'],
	['fullFocus', 'idleAllNodes'],
	['fullFocusDynasty24', 'idleDynasty24'],
	['fullFocusDynasty8', 'idleDynasty8'],
	['fullFocusDynasty0', 'idleDynasty0'],
] as const satisfies readonly (readonly [ScenarioName, ScenarioName])[];

/** Formats a study as Markdown. */
export function formatStudy(games: readonly StudyGame[]): string {
	const of = (scenario: ScenarioName) => games.filter((game) => game.scenario === scenario);
	const played = (Object.keys(SCENARIOS) as ScenarioName[]).filter((name) => of(name).length > 0);
	return [
		'## Pace',
		...played.flatMap((name) => [
			'',
			`### ${name}, median of ${of(name).length}`,
			'',
			...pace(of(name)),
		]),
		'',
		`## All runs from ascension ${LATER_RUNS_FROM} on`,
		'',
		...table(
			[
				'Player',
				'Minutes',
				'Climb',
				'Cases',
				'Minutes per case',
				'Levels',
				'Longest wait',
				'Renown share',
				'Most runs without a new best',
			],
			played.map((name) => [name, ...laterRuns(of(name))]),
		),
		'',
		'## Hours to a circuit, geometric mean',
		'',
		...table(
			['Player', ...CIRCUITS.map((circuit) => `Circuit ${circuit}`)],
			played.map((name) => [
				name,
				...CIRCUITS.map((circuit) => {
					const hours = hoursTo(of(name), circuit);
					return hours ? geometricMean(hours).toFixed(1) : '-';
				}),
			]),
		),
		'',
		'## Active play against idle play, with the 95% margin',
		'',
		...table(
			['Active', 'Idle', ...CIRCUITS.map((circuit) => `Circuit ${circuit}`)],
			COMPARISONS.map(([active, idle]) => [
				active,
				idle,
				...CIRCUITS.map((circuit) => {
					const speed = compareSpeed(of(active), of(idle), circuit);
					return speed
						? `${speed.ratio.toFixed(2)} (${speed.low.toFixed(2)}-${speed.high.toFixed(2)})`
						: '-';
				}),
			]),
		),
	].join('\n');
}

function pace(games: readonly StudyGame[]): string[] {
	return table(
		[
			'Run',
			'Hours',
			'Circuit',
			'Minutes',
			'Climb',
			'Cups',
			'Cases',
			'Levels',
			'Items',
			'Tree',
			'Strength',
		],
		RUNS.flatMap((run) => {
			const runs = games.flatMap((game) => game.runs[run - 1] ?? []);
			if (runs.length < games.length) return [];
			const middle = (read: (run: StudyRun) => number) => median(runs.map(read));
			return [
				[
					String(run),
					middle(({ hours }) => hours).toFixed(1),
					middle(({ circuit }) => circuit).toFixed(0),
					middle(({ minutes }) => minutes).toFixed(0),
					runs[0]!.climbMinutes === null
						? '-'
						: middle(({ climbMinutes }) => climbMinutes ?? NaN).toFixed(1),
					middle(({ cupsWon }) => cupsWon).toFixed(0),
					middle(({ casesBought }) => casesBought).toFixed(0),
					middle(({ levelsBought }) => levelsBought).toFixed(0),
					`1e${middle(({ itemPower }) => itemPower).toFixed(1)}`,
					`1e${middle(({ treePower }) => treePower).toFixed(1)}`,
					middle(({ strength }) => strength).toFixed(0),
				],
			];
		}),
	);
}

/** The middle value and the range that holds 90% of the runs. */
function laterRuns(games: readonly StudyGame[]): string[] {
	const runs = games.flatMap((game) => game.runs.slice(LATER_RUNS_FROM - 1));
	const spread = (read: (run: StudyRun) => number, digits = 0) => {
		const values = runs.map(read).toSorted((a, b) => a - b);
		const at = (share: number) => values[Math.floor(share * (values.length - 1))]!.toFixed(digits);
		return `${at(0.5)} (${at(0.05)}-${at(0.95)}, most ${at(1)})`;
	};
	return [
		spread(({ minutes }) => minutes),
		spread(({ climbMinutes }) => climbMinutes ?? NaN, 1),
		spread(({ casesBought }) => casesBought),
		spread(({ minutes, casesBought }) => minutes / casesBought, 2),
		spread(({ levelsBought }) => levelsBought),
		spread(({ longestWait }) => longestWait, 1),
		spread(({ renownShare }) => renownShare, 2),
		String(Math.max(...games.map(longestDrought))),
	];
}

/** The most runs in a row that didn't get any further than the best run before them. */
export function longestDrought({ runs }: Pick<StudyGame, 'runs'>): number {
	let best = 0;
	let since = 0;
	let longest = 0;
	for (const { circuit } of runs) {
		since = circuit > best ? 0 : since + 1;
		best = Math.max(best, circuit);
		longest = Math.max(longest, since);
	}
	return longest;
}

export interface Speed {
	/** How many times as fast the active player is. */
	readonly ratio: number;
	/** With 95% certainty, the true value is between these. */
	readonly low: number;
	readonly high: number;
}

/**
 * Hours to a circuit, idle divided by active. Lucky drops can halve them for one player, so this uses
 * geometric means over many seeds. Null when anyone didn't get that far.
 */
export function compareSpeed(
	active: readonly StudyGame[],
	idle: readonly StudyGame[],
	circuit: number,
): Speed | null {
	const [activeHours, idleHours] = [hoursTo(active, circuit), hoursTo(idle, circuit)];
	// One seed says nothing about luck.
	if (!activeHours || !idleHours || activeHours.length < 2 || idleHours.length < 2) return null;
	const ratio = geometricMean(idleHours) / geometricMean(activeHours);
	const margin = Math.exp(1.96 * Math.hypot(logError(activeHours), logError(idleHours)));
	return { ratio, low: ratio / margin, high: ratio * margin };
}

/** Null when anyone didn't get that far, because leaving them out would make the rest look fast. */
export function hoursTo(games: readonly StudyGame[], circuit: number): number[] | null {
	const hours = games.flatMap((game) => game.hoursToCircuit[circuit] ?? []);
	return hours.length === games.length && hours.length > 0 ? hours : null;
}

export function median(values: readonly number[]): number {
	const sorted = values.toSorted((a, b) => a - b);
	const middle = (sorted.length - 1) / 2;
	return (sorted[Math.floor(middle)]! + sorted[Math.ceil(middle)]!) / 2;
}

export function geometricMean(values: readonly number[]): number {
	return Math.exp(mean(values.map(Math.log)));
}

const mean = (values: readonly number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

/** The standard error of the mean of the logarithms. */
function logError(values: readonly number[]): number {
	const logs = values.map(Math.log);
	const center = mean(logs);
	const variance = logs.reduce((sum, log) => sum + (log - center) ** 2, 0) / (logs.length - 1);
	return Math.sqrt(variance / logs.length);
}
