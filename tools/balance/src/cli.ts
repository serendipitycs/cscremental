import { parseArgs } from 'node:util';
import { loadContent } from '@cscremental/content/node';
import { play } from './play.ts';
import { PLAYERS, type PlayerName } from './players.ts';
import { formatPlay } from './report.ts';

const { values } = parseArgs({
	options: {
		player: { type: 'string', default: 'typical' },
		minutes: { type: 'string', default: '240' },
		'stops-aiming': { type: 'string' },
		seed: { type: 'string', default: 'balance' },
	},
});

function wholeMinutes(option: string, value: string): number {
	const minutes = Number(value);
	if (!Number.isInteger(minutes) || minutes < 1) {
		throw new Error(`--${option} must be a whole number of at least 1`);
	}
	return minutes;
}

if (!Object.hasOwn(PLAYERS, values.player)) {
	throw new Error(`--player must be one of ${Object.keys(PLAYERS).join(', ')}`);
}
const player = PLAYERS[values.player as PlayerName];
const stopsAiming =
	values['stops-aiming'] === undefined
		? player.stopsAiming
		: wholeMinutes('stops-aiming', values['stops-aiming']);
const options = { minutes: wholeMinutes('minutes', values.minutes), seed: values.seed };
const report = play(loadContent(), { ...player, stopsAiming }, options);
console.log(formatPlay(report, values.player, options));
