import type { TargetType } from '@cscremental/content';
import { seedRng, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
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
	/** Pays and fills double, and is drawn in another color. Plates never are. */
	readonly bonus: boolean;
	/** The other half of a pair, even after that one was hit. */
	readonly partnerId: number | null;
	/** Set while the other half of a pair was hit and there is still time to hit this one too. */
	readonly partnerHit: {
		readonly ticksLeft: number;
		/** What that hit filled less than a headshot. This half makes up for it. */
		readonly missingScore: number;
	} | null;
}

/** Never saved, so it starts fresh whenever the game opens. */
export interface RangeState {
	/** Its own generator, so that aiming never changes what cases drop. */
	readonly rng: RngState;
	readonly mode: AimMode;
	/** The player taps, which five lanes allows too. Taps get more time for a pair. */
	readonly isTouch: boolean;
	readonly targets: readonly Target[];
	readonly nextTargetId: number;
	/** The type that comes next, if it is already rolled and waits for room. */
	readonly nextType: TargetType['id'] | null;
	/** Until the next target may appear. */
	readonly spawnTicksLeft: number;
	readonly ammo: number;
	/** Null when not reloading. */
	readonly reloadTicksLeft: number | null;
	/** Where the player holds to fire, or null. */
	readonly heldAim: Aim | null;
	/** Progress towards the next shot while holding. 1 is a whole shot. */
	readonly holdProgress: number;
	/** Hits in a row, up to `RANGE.maxStreak`. A miss halves it. */
	readonly streak: number;
	/** From 0 to 1, where 1 is a full Focus bar. */
	readonly focus: number;
	/** Since the last shot, or since the game opened. */
	readonly ticksSinceShot: number;
	/**
	 * Ticks of Focus income that no hit has been set against yet, up to `RANGE.shootingSeconds`. A hit
	 * only pays what it is worth beyond them. Can be a fraction.
	 */
	readonly focusTicksOwed: number;
}

/** Takes the saved generator only as a seed and leaves it unchanged. */
export function createRangeState(savedRng: RngState): RangeState {
	return {
		rng: seedRng(`range ${savedRng.join(' ')}`),
		mode: 'mouse',
		isTouch: false,
		targets: [],
		nextTargetId: 1,
		nextType: null,
		spawnTicksLeft: 0,
		ammo: RANGE.magazineSize,
		reloadTicksLeft: null,
		heldAim: null,
		holdProgress: 0,
		streak: 0,
		focus: 0,
		ticksSinceShot: 0,
		focusTicksOwed: 0,
	};
}

export function withRange(state: GameState, change: Partial<RangeState>): GameState {
	const range = { ...state.session.range, ...change };
	return { ...state, session: { ...state.session, range } };
}
