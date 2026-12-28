import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { loadContent } from '@cscremental/content/node';
import { formatStudy } from './study-report.ts';
import { playScenario, SCENARIOS, type ScenarioName, type StudyGame } from './study.ts';

/**
 * Plays the scenarios in `study.ts` with many seeds, on every core, and prints a report as Markdown.
 * Each finished game is added to `--file`, so a study that was stopped continues where it was. Use
 * another file after changing rules or content.
 */
async function main(): Promise<void> {
	const { values } = parseArgs({
		options: {
			file: { type: 'string' },
			seeds: { type: 'string', default: '10' },
			scenarios: { type: 'string', default: Object.keys(SCENARIOS).join(',') },
		},
	});
	const { file } = values;
	if (!file) throw new Error('--file must name a file for the results');
	const seeds = Number(values.seeds);
	if (!Number.isInteger(seeds) || seeds < 1) throw new Error('--seeds must be a whole number');
	const scenarios = values.scenarios.split(',').map(scenarioName);

	const finished = new Set(readGames(file).map(({ scenario, seed }) => `${scenario} ${seed}`));
	// Seed by seed, so that a study that was stopped has about as many games of each player.
	const jobs = Array.from({ length: seeds }, (_, index) => `study-${index + 1}`)
		.flatMap((seed) => scenarios.map((scenario): Job => ({ scenario, seed })))
		.filter(({ scenario, seed }) => !finished.has(`${scenario} ${seed}`));
	await playAll(jobs, (game) => {
		appendFileSync(file, `${JSON.stringify(game)}\n`);
		console.error(`${game.scenario} ${game.seed} finished, ${jobs.length} not started yet`);
	});
	console.log(formatStudy(readGames(file)));
}

interface Job {
	readonly scenario: ScenarioName;
	readonly seed: string;
}

function scenarioName(name: string): ScenarioName {
	if (Object.hasOwn(SCENARIOS, name)) return name as ScenarioName;
	throw new Error(`--scenarios may only have ${Object.keys(SCENARIOS).join(', ')}`);
}

function readGames(file: string): StudyGame[] {
	if (!existsSync(file)) return [];
	const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
	return lines.map((line) => JSON.parse(line) as StudyGame);
}

/** Takes the jobs off the list one by one. */
async function playAll(jobs: Job[], onFinished: (game: StudyGame) => void): Promise<void> {
	const cores = Math.min(availableParallelism(), jobs.length);
	await Promise.all(
		Array.from({ length: cores }, () => {
			const worker = new Worker(new URL(import.meta.url));
			return new Promise<void>((resolve, reject) => {
				const playNext = () => {
					const job = jobs.shift();
					if (job) return worker.postMessage(job);
					worker.terminate().then(() => resolve(), reject);
				};
				worker.on('error', reject);
				worker.on('message', (game: StudyGame) => {
					onFinished(game);
					playNext();
				});
				playNext();
			});
		}),
	);
}

function playOnRequest(): void {
	const content = loadContent();
	parentPort!.on('message', ({ scenario, seed }: Job) => {
		parentPort!.postMessage(playScenario(content, scenario, seed));
	});
}

if (isMainThread) await main();
else playOnRequest();
