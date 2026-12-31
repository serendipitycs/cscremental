import type { Num } from '@cscremental/sim';
import { percent } from './percent.ts';
import type { UpgradeGain } from './upgrade-gain.ts';

/** The second line of an upgrade. It has to stay short, because the row is one button high. */
export interface GainLine {
	readonly text: string;
	/** Whether it promises something, which turns it green. */
	readonly isGain: boolean;
}

const UNLOCKS = { autoReload: 'Reloads by itself', holdToFire: 'Fires while held' } as const;
const FULL = { mouse: 'at once', touch: 'on touch', lanes: 'in lanes' } as const;

/** A bought-out upgrade has no next level, so it only names what the player has. */
export function gainLine(
	gain: UpgradeGain | null,
	isMax: boolean,
	amount: (value: Num) => string,
): GainLine | null {
	const change = (now: string, next: string, unit: string): GainLine => ({
		text: isMax ? `${next} ${unit}` : `${now} → ${next} ${unit}`,
		isGain: true,
	});
	switch (gain?.kind) {
		case undefined:
			return null;
		case 'hit-pay':
			return change(amount(gain.now), amount(gain.next), 'a hit');
		case 'targets':
			return change(`${gain.now}`, `${gain.next}`, 'targets');
		case 'hitbox':
			return change(percent(gain.now), percent(gain.next), 'bigger');
		case 'bonus':
			return change(percent(gain.now), percent(gain.next), 'chance');
		case 'unlock':
			return { text: UNLOCKS[gain.unlock], isGain: true };
		case 'targets-full':
			return { text: `${gain.max} max ${FULL[gain.mode]}`, isGain: false };
		case 'no-heads':
			return { text: 'No heads in lanes', isGain: false };
		case 'focus-covers':
			return { text: 'Hits fill Focus', isGain: false };
		case 'subbed-out':
			return { text: 'You’re subbed out', isGain: false };
	}
}

/** Why the next level does nothing right now, for the tip. */
export function noGainReason(gain: UpgradeGain | null): string | null {
	switch (gain?.kind) {
		case 'targets-full':
			return gain.mode === 'lanes'
				? `Five lanes never show more than ${gain.max} targets at once.`
				: `Touch never shows more than ${gain.max} targets at once.`;
		case 'no-heads':
			return 'Targets in five lanes have no head, so this only helps with free aim.';
		case 'focus-covers':
			return 'Hits fill Focus instead, so this doesn’t raise income.';
		case 'subbed-out':
			return 'You’re subbed out, so this doesn’t raise income.';
		case undefined:
		case 'hit-pay':
		case 'targets':
		case 'hitbox':
		case 'bonus':
		case 'unlock':
			return null;
	}
}
