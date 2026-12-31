import type { TargetType } from '@cscremental/content';
import { nextUint32, type RngState, type Roll } from '../../rng.ts';
import { TICKS_PER_SECOND } from '../../time.ts';
import { AIM_MODES, LANES, RANGE, RANGE_HEIGHT, RANGE_WIDTH } from '../numbers.ts';
import type { Point, RangeState, Target } from '../state.ts';

/** Places tried per tick. In a crowded range the target appears a tick later instead. */
const PLACE_ATTEMPTS = 8;

/** What placing needs to know about the range. */
export type Room = Pick<RangeState, 'rng' | 'mode' | 'targets' | 'nextTargetId'>;

/** Everything about a new target that doesn't depend on its place. */
export function newTarget(type: TargetType, { mode, nextTargetId }: Room) {
	return {
		id: nextTargetId,
		type: type.id,
		bodyRadius: type.bodyRadius * AIM_MODES[mode].targetScale,
		speed: 0,
		ageTicks: 0,
		lifeTicks: Math.round(type.seconds * TICKS_PER_SECOND),
		hitsLeft: type.id === 'plate' ? type.hits : 1,
		bonus: false,
		partnerId: null,
		partnerHit: null,
	} satisfies Partial<Target>;
}

/** Null when it finds no room. */
export function placeStill(type: TargetType, room: Room): Roll<Target | null> {
	return room.mode === 'lanes' ? placeInLane(type, room) : placeAnywhere(type, room);
}

/** Lane targets have no head, because a key can't choose between head and body. */
function placeInLane(type: TargetType, room: Room): Roll<Target | null> {
	const { rng, targets } = room;
	const free = Array.from({ length: LANES }, (_, lane) => lane).filter((lane) =>
		targets.every((target) => target.lane !== lane),
	);
	const roll = rollBetween(rng, 0, free.length);
	const lane = free[Math.floor(roll.value)];
	if (lane === undefined) return { value: null, rng };
	const body = { x: laneCenter(lane), y: RANGE_HEIGHT / 2 };
	return { value: { ...newTarget(type, room), body, head: null, lane }, rng: roll.rng };
}

function placeAnywhere(type: TargetType, room: Room): Roll<Target | null> {
	const base = newTarget(type, room);
	const headRadius = headRadiusOf(type, room);
	const side = base.bodyRadius + RANGE.edgeGap;
	let { rng } = room;
	for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
		const x = rollBetween(rng, side, RANGE_WIDTH - side);
		const y = rollBetween(x.rng, side + headRadius * 2, RANGE_HEIGHT - side);
		rng = y.rng;
		const body = { x: x.value, y: y.value };
		const head = headOn(body, base.bodyRadius, headRadius);
		const target = { ...base, body, head, lane: null };
		if (hasRoom(target, room)) return { value: target, rng };
	}
	return { value: null, rng };
}

/** 0 for a type without a head. */
export function headRadiusOf(type: TargetType, { mode }: Room): number {
	return type.id === 'plate' ? 0 : type.headRadius * AIM_MODES[mode].targetScale;
}

export function headOn(body: Point, bodyRadius: number, headRadius: number): Target['head'] {
	if (headRadius === 0) return null;
	return { center: { x: body.x, y: body.y - bodyRadius - headRadius }, radius: headRadius };
}

export const laneCenter = (lane: number): number => ((lane + 0.5) * RANGE_WIDTH) / LANES;

export function hasRoom(target: Target, { mode, targets }: Room): boolean {
	return targets.every((other) => isApart(target, other, AIM_MODES[mode].gap));
}

function isApart(a: Target, b: Target, gap: number): boolean {
	const [first, second] = [sidesOf(a), sidesOf(b)];
	return (
		first.left >= second.right + gap ||
		second.left >= first.right + gap ||
		topOf(a) >= b.body.y + b.bodyRadius + gap ||
		topOf(b) >= a.body.y + a.bodyRadius + gap
	);
}

/** A runner also needs everything ahead of it, so that it never runs across another target. */
function sidesOf({ body, bodyRadius, speed }: Target): { left: number; right: number } {
	return {
		left: speed < 0 ? -Infinity : body.x - bodyRadius,
		right: speed > 0 ? Infinity : body.x + bodyRadius,
	};
}

function topOf({ body, bodyRadius, head }: Target): number {
	return head ? head.center.y - head.radius : body.y - bodyRadius;
}

export function rollBetween(rng: RngState, min: number, max: number): Roll<number> {
	const roll = nextUint32(rng);
	return { value: min + (roll.value / 2 ** 32) * (max - min), rng: roll.rng };
}
