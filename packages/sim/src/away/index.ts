import type { Content } from '@cscremental/content';
import { teamIncome } from '../income.ts';
import { modifiedNumber } from '../modifiers.ts';
import type { Num } from '../num.ts';
import type { FeatureRules } from '../rules.ts';
import type { GameState } from '../state.ts';
import { laterDay } from './calendar.ts';
import { AWAY_HOURS, AWAY_SHARE } from './numbers.ts';

export type AwayCommand = {
	/**
	 * The app sends this when it opens a saved game, when the device wakes up, and with 0 seconds when
	 * a new day starts.
	 */
	readonly type: 'returnFromAway';
	/** The time that wasn't paid yet. Negative when the clock was set back. */
	readonly seconds: number;
	/** The calendar day on the device, such as "2026-12-27". */
	readonly today: string;
};

export type AwayEvent =
	/** Comes with every `returnFromAway`, also when the day is still the same. */
	| {
			readonly type: 'daySeen';
			/** `latestDay` from before, or null when the game had never seen one. */
			readonly previousDay: string | null;
			/** The new `latestDay`. */
			readonly day: string;
	  }
	| {
			readonly type: 'awayIncomePaid';
			/** The whole time away. */
			readonly awaySeconds: number;
			/** The time that was paid for, which has a limit. */
			readonly seconds: number;
			readonly money: Num;
	  };

export const awayRules: FeatureRules<AwayCommand> = {
	commands: {
		returnFromAway: (state, { seconds: awaySeconds, today }, { content, emit }) => {
			const { run, permanent } = state;
			const latestDay = laterDay(permanent.latestDay, today);
			const next = { ...state, permanent: { ...permanent, latestDay } };
			emit({ type: 'daySeen', previousDay: permanent.latestDay, day: latestDay });

			const seconds = Math.min(awaySeconds, awayLimitSeconds(state, content));
			if (seconds <= 0) return next;
			const money = teamIncome(state, content).mul(awayShare(state, content)).mul(seconds);
			if (money.lte(0)) return next;
			emit({ type: 'awayIncomePaid', awaySeconds, seconds, money });
			return { ...next, run: { ...run, money: run.money.add(money) } };
		},
	},
};

/** The part of `teamIncome` earned while the game is closed, such as 0.5. */
export function awayShare(state: GameState, content: Content): number {
	return modifiedNumber(state, content, 'awayIncome', AWAY_SHARE);
}

/** The longest time away that is paid for. */
export function awayLimitSeconds(state: GameState, content: Content): number {
	return modifiedNumber(state, content, 'awayHours', AWAY_HOURS) * 60 * 60;
}
