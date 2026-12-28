import { parentPort } from 'node:worker_threads';
import { loadContent } from '@cscremental/content/node';
import { playScenario, type StudyJob } from './study.ts';

/** Plays one game after the other for `playStudy`. */
const content = loadContent();
parentPort!.on('message', ({ scenario, seed, change }: StudyJob) => {
	parentPort!.postMessage(playScenario(content, scenario, seed, change));
});
