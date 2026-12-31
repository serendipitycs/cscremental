import type { Content } from '@cscremental/content';
import {
	bonusBotChance,
	hasAimUnlock,
	modifiedNumber,
	nextUint32,
	RANGE,
	RANGE_HEIGHT,
	RANGE_WIDTH,
	seedRng,
	TICKS_PER_SECOND,
	type Command,
	type GameEvent,
	type GameState,
	type Point,
	type RangeState,
	type RngState,
	type Target,
} from '@cscremental/sim';
import type { AimSkill } from './players.ts';

/** Shooting and one short pause. The pause must stay below `RANGE.shootingSeconds`, or cups wait. */
const ROUND_TICKS = 5 * TICKS_PER_SECOND;

/** What the next shot is meant for. A shot that will miss is planned too. */
type Plan = { readonly targetId: number; readonly part: 'body' | 'head' } | { readonly at: Point };

/** Returns false when the rules refused the command. */
export type Send = (command: Command) => boolean;

/** Hands on the mouse: reacts to the targets on screen, one tick at a time. */
export class Shooter {
	readonly #skill: AimSkill;
	#rng: RngState;
	#tick = 0;
	/** Ticks spent aiming, without pauses and reloads. */
	#aimed = 0;
	/** The value of `#aimed` at which the aim has reached the next target. */
	#readyAt = 0;
	#plan: Plan | null = null;

	constructor(skill: AimSkill, seed: string) {
		this.#skill = skill;
		this.#rng = seedRng(`shooter ${seed}`);
	}

	/** Call it after every tick, with what happened since the last call. */
	act(state: GameState, content: Content, events: readonly GameEvent[], send: Send): void {
		this.#tick++;
		const { range } = state.session;
		if (events.some(({ type }) => type === 'targetHit' || type === 'shotMissed')) {
			this.#shotFired(state, content);
		}

		if (range.reloadTicksLeft !== null) return;
		if (range.ammo <= 0) {
			send({ type: 'reload' });
			return;
		}

		const isLooking = this.#tick % ROUND_TICKS < this.#skill.attention * ROUND_TICKS;
		if (isLooking) this.#aimed++;
		if (range.heldAim) {
			const aim = isLooking ? this.#nextAim(range) : null;
			if (!isSamePoint(aim, range.heldAim)) send({ type: 'holdFire', aim });
			return;
		}

		if (!isLooking || this.#aimed < this.#readyAt) return;
		const aim = this.#nextAim(range);
		if (!aim || !send({ type: 'shoot', aim })) return;
		if (hasAimUnlock(state, content, 'holdToFire') && this.#skill.holds) {
			send({ type: 'holdFire', aim });
		}
	}

	#shotFired(state: GameState, content: Content): void {
		this.#plan = null;
		const interval = TICKS_PER_SECOND / shotsPerSecond(state, content, this.#skill);
		// Counts from when the shot was due, so that whole ticks don't slow the player down.
		this.#readyAt = Math.max(this.#readyAt, this.#aimed - 1) + interval;
	}

	/** Null while there is nothing to shoot at. */
	#nextAim({ targets }: RangeState): Point | null {
		const planned = this.#plan && pointOf(this.#plan, targets);
		if (planned) return planned;
		if (targets.length === 0) return null;
		this.#plan = this.#makePlan(targets);
		return pointOf(this.#plan, targets);
	}

	#makePlan(targets: readonly Target[]): Plan {
		if (this.#roll() >= this.#skill.accuracy) return { at: this.#emptyPoint(targets) };
		// The one that stays longest, because a held shot can take half a second to come.
		const target = targets.reduce((a, b) => (ticksLeft(b) > ticksLeft(a) ? b : a));
		const part = target.head && this.#roll() < this.#skill.headshots ? 'head' : 'body';
		return { targetId: target.id, part };
	}

	/** Far enough from every target that the wider margins for touch don't count it as a hit. */
	#emptyPoint(targets: readonly Target[]): Point {
		let best = { point: { x: 0, y: 0 }, room: -Infinity };
		for (let attempt = 0; attempt < 10; attempt++) {
			const point = { x: this.#roll() * RANGE_WIDTH, y: this.#roll() * RANGE_HEIGHT };
			const room = Math.min(...targets.map((target) => distanceTo(target, point)));
			if (room > best.room) best = { point, room };
		}
		return best.point;
	}

	#roll(): number {
		const { value, rng } = nextUint32(this.#rng);
		this.#rng = rng;
		return value / 2 ** 32;
	}
}

/** How fast the player shoots while looking at the range. */
export function shotsPerSecond(state: GameState, content: Content, skill: AimSkill): number {
	if (!hasAimUnlock(state, content, 'holdToFire')) return skill.shotsPerSecond;
	const fireRate = modifiedNumber(state, content, 'fireRate', RANGE.fireRate);
	const rate = skill.holds ? fireRate : (skill.shotsPerSecond * fireRate) / RANGE.fireRate;
	return Math.min(rate, RANGE.maxHitsPerSecond);
}

/** What the player can expect from the range, counted in body hits per second without a streak. */
export function expectedHits(state: GameState, content: Content, skill: AimSkill): number {
	const rate = shotsPerSecond(state, content, skill);
	const magazineSeconds = RANGE.magazineSize / rate;
	const shooting = hasAimUnlock(state, content, 'autoReload')
		? 1
		: magazineSeconds / (magazineSeconds + RANGE.reloadSeconds);
	const extra = Math.floor(
		Math.min(4, Math.max(0, modifiedNumber(state, content, 'extraTargets', 0))),
	);
	const targets = 1 + extra;
	const fill = 0.55 + 0.1125 * (targets - 1);
	const hitbox = 1 + Math.min(0.5, modifiedNumber(state, content, 'headHitbox', 0)) * 0.4;
	const bonus = 1 + bonusBotChance(state, content);
	return rate * shooting * skill.attention * payPerShot(skill) * fill * hitbox * bonus;
}

const knownPay = new WeakMap<AimSkill, number>();

/** The average pay of a shot in body hits, with headshots, streaks and misses. */
export function payPerShot(skill: AimSkill): number {
	const known = knownPay.get(skill);
	if (known !== undefined) return known;
	const shots = 20_000;
	let rng = seedRng('pay per shot');
	let streak = 0;
	let sum = 0;
	for (let shot = 0; shot < shots; shot++) {
		const roll = nextUint32(rng);
		rng = roll.rng;
		if (roll.value / 2 ** 32 < skill.accuracy) {
			sum += 1 + RANGE.streakBonus * streak;
			streak = Math.min(streak + 1, RANGE.maxStreak);
		} else {
			streak = Math.floor(streak * RANGE.missKeeps);
		}
	}
	const pay = (sum / shots) * (1 + skill.headshots * (RANGE.headshotMultiplier - 1));
	knownPay.set(skill, pay);
	return pay;
}

function pointOf(plan: Plan, targets: readonly Target[]): Point | null {
	if ('at' in plan) return plan.at;
	const target = targets.find(({ id }) => id === plan.targetId);
	if (!target) return null;
	return plan.part === 'head' && target.head ? target.head.center : target.body;
}

const ticksLeft = ({ lifeTicks, ageTicks }: Target) => lifeTicks - ageTicks;

/** From the edge of the target, so it's negative inside. */
export function distanceTo({ body, bodyRadius, head }: Target, { x, y }: Point): number {
	const toBody = Math.hypot(body.x - x, body.y - y) - bodyRadius;
	if (!head) return toBody;
	return Math.min(toBody, Math.hypot(head.center.x - x, head.center.y - y) - head.radius);
}

function isSamePoint(a: Point | null, b: RangeState['heldAim']): boolean {
	if (!a || !b) return a === b;
	return 'x' in b && a.x === b.x && a.y === b.y;
}
