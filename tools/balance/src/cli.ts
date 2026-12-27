import { parseArgs } from 'node:util';
import { loadContent } from '@cscremental/content/node';
import { formatReport } from './report.ts';
import { simulate } from './simulate.ts';

const { values } = parseArgs({
	options: {
		minutes: { type: 'string', default: '60' },
		'actions-per-second': { type: 'string', default: '2' },
		seed: { type: 'string', default: 'balance' },
	},
});

const minutes = Number(values.minutes);
const actionsPerSecond = Number(values['actions-per-second']);
if (!Number.isInteger(minutes) || minutes < 1) {
	throw new Error('--minutes must be a whole number of at least 1');
}
if (!Number.isFinite(actionsPerSecond) || actionsPerSecond < 0) {
	throw new Error('--actions-per-second must be 0 or more');
}

const options = { seconds: minutes * 60, actionsPerSecond, seed: values.seed };
console.log(formatReport(simulate(loadContent(), options), options));
