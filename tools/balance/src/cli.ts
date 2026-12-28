import { parseArgs } from 'node:util';
import { loadContent } from '@cscremental/content/node';
import { play } from './play.ts';
import { PLAYERS, type PlayerName } from './players.ts';
import { formatPlay, formatReport } from './report.ts';
import { simulate } from './simulate.ts';

const { values } = parseArgs({
	options: {
		player: { type: 'string' },
		minutes: { type: 'string' },
		'stops-aiming': { type: 'string' },
		'actions-per-second': { type: 'string', default: '2' },
		seed: { type: 'string', default: 'balance' },
	},
});

function wholeMinutes(option: 'minutes' | 'stops-aiming', fallback: number): number {
	const minutes = Number(values[option] ?? fallback);
	if (!Number.isInteger(minutes) || minutes < 1) {
		throw new Error(`--${option} must be a whole number of at least 1`);
	}
	return minutes;
}

const { seed } = values;
if (values.player === undefined) {
	const actionsPerSecond = Number(values['actions-per-second']);
	if (!Number.isFinite(actionsPerSecond) || actionsPerSecond < 0) {
		throw new Error('--actions-per-second must be 0 or more');
	}
	const options = { seconds: wholeMinutes('minutes', 60) * 60, actionsPerSecond, seed };
	console.log(formatReport(simulate(loadContent(), options), options));
} else {
	if (!Object.hasOwn(PLAYERS, values.player)) {
		throw new Error(`--player must be one of ${Object.keys(PLAYERS).join(', ')}`);
	}
	const player = PLAYERS[values.player as PlayerName];
	const stopsAiming =
		values['stops-aiming'] === undefined ? player.stopsAiming : wholeMinutes('stops-aiming', 1);
	const options = { minutes: wholeMinutes('minutes', 240), seed };
	const report = play(loadContent(), { ...player, stopsAiming }, options);
	console.log(formatPlay(report, values.player, options));
}
