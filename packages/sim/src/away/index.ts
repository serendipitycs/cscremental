import type { Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';

export type AwayCommand = {
	/** The app sends this once when it opens a saved game. */
	readonly type: 'returnFromAway';
	/** Since the last save. Negative when the clock was set back. */
	readonly seconds: number;
	/** The calendar day on the device, such as "2026-12-27". */
	readonly today: string;
};

export type AwayEvent = {
	readonly type: 'awayIncomePaid';
	/** The time that was paid for, which has a limit. */
	readonly seconds: number;
	readonly money: Num;
};

/** Missing: closed-game income, as a share of `teamIncome`, and `latestDay`. That is `i8`. */
export const awayRules: FeatureRules<AwayCommand> = {
	commands: { returnFromAway: notBuilt },
};
