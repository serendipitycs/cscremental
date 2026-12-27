import type { TargetType } from '@cscremental/content';
import { seedRng, type RngState } from '../rng.ts';
import { RANGE } from './numbers.ts';

/** How the player aims. Touch gets larger and fewer targets, and lanes are for keys 1 to 5. */
export type AimMode = 'mouse' | 'touch' | 'lanes';

export interface Point {
	readonly x: number;
	readonly y: number;
}

/** Where a shot goes: a place in the range, or a lane from 0 to 4. */
export type Aim = Point | { readonly lane: number };

export interface Target {
	/** Unique until the game is closed. */
	readonly id: number;
	readonly type: TargetType['id'];
	/** The center of the body. */
	readonly body: Point;
	readonly bodyRadius: number;
	/** Null for a target without a head. */
	readonly head: { readonly center: Point; readonly radius: number } | null;
	/** Set only when the player aims by lane. */
	readonly lane: number | null;
	/** Range units per second to the right, or 0 for a target that stands still. */
	readonly speed: number;
	readonly ageTicks: number;
	/** The age at which it leaves. */
	readonly lifeTicks: number;
	/** Hits it still takes to fall. */
	readonly hitsLeft: number;
	/** The other half of a pair, even after that one was hit. */
	readonly partnerId: number | null;
}

/** Never saved, so it starts fresh whenever the game opens. */
export interface RangeState {
	/** Its own generator, so that aiming never changes what cases drop. */
	readonly rng: RngState;
	readonly mode: AimMode;
	readonly targets: readonly Target[];
	readonly nextTargetId: number;
	readonly ammo: number;
	/** Null when not reloading. */
	readonly reloadTicksLeft: number | null;
	/** Where the player holds to fire, or null. */
	readonly heldAim: Aim | null;
	/** Hits in a row. A miss halves it. */
	readonly streak: number;
	/** From 0 to 1, where 1 is a full Focus bar. */
	readonly focus: number;
	/** Since the last shot, or since the game opened. */
	readonly ticksSinceShot: number;
}

/** Takes the saved generator only as a seed and leaves it unchanged. */
export function createRangeState(savedRng: RngState): RangeState {
	return {
		rng: seedRng(`range ${savedRng.join(' ')}`),
		mode: 'mouse',
		targets: [],
		nextTargetId: 1,
		ammo: RANGE.magazineSize,
		reloadTicksLeft: null,
		heldAim: null,
		streak: 0,
		focus: 0,
		ticksSinceShot: 0,
	};
}
