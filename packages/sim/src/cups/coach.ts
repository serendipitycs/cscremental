import type { FeatureRules } from '../rules.ts';

/**
 * Missing: buying upgrades, training, cups, cases and circuit sources (`buySource`) once
 * `coachUnlocked` is true. That is `r3`. Use `rules.apply`, so the Coach pays what a player pays.
 * Picking recruits and equipping items belong to `recruits/` and `items/`.
 */
export const coachRules: FeatureRules<never> = {
	commands: {},
};
