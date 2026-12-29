import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { StudyGame, StudyJob } from './study.ts';

/**
 * Plays games on every core, in the order of the list. Tests use it too, because the simulation takes
 * about twice as long inside the test runner.
 */
export async function playStudy(
	jobs: readonly StudyJob[],
	onFinished: (game: StudyGame, waiting: number) => void = () => {},
): Promise<StudyGame[]> {
	const games: StudyGame[] = [];
	let next = 0;
	const cores = Math.min(availableParallelism(), jobs.length);
	await Promise.all(
		Array.from({ length: cores }, () => {
			const worker = new Worker(new URL('./study-worker.ts', import.meta.url), {
				execArgv: ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'],
			});
			return new Promise<void>((resolve, reject) => {
				let index = 0;
				const playNext = () => {
					index = next++;
					const job = jobs[index];
					if (job) return worker.postMessage(job);
					worker.terminate().then(() => resolve(), reject);
				};
				worker.on('error', reject);
				worker.on('message', (game: StudyGame) => {
					games[index] = game;
					onFinished(game, Math.max(0, jobs.length - next));
					playNext();
				});
				playNext();
			});
		}),
	);
	return games;
}
