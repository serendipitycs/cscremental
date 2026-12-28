import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { playStudy } from './study-pool.ts';
import { formatStudy } from './study-report.ts';
import { SCENARIOS, type ScenarioName, type StudyGame, type StudyJob } from './study.ts';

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
		.flatMap((seed) => scenarios.map((scenario): StudyJob => ({ scenario, seed })))
		.filter(({ scenario, seed }) => !finished.has(`${scenario} ${seed}`));
	await playStudy(jobs, (game, waiting) => {
		appendFileSync(file, `${JSON.stringify(game)}\n`);
		console.error(`${game.scenario} ${game.seed} finished, ${waiting} not started yet`);
	});
	console.log(formatStudy(readGames(file)));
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

await main();
