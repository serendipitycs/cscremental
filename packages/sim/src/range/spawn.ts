import type { Content } from '@cscremental/content';
import { nextUint32, type RngState, type Roll } from '../rng.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { AIM_MODES, LANES, RANGE, RANGE_HEIGHT, RANGE_WIDTH } from './numbers.ts';
import type { Point, RangeState, Target } from './state.ts';

/** Places tried per tick. In a crowded range the target appears a tick later instead. */
const PLACE_ATTEMPTS = 8;

/**
 * Adds a target when one is due and there is room for it.
 *
 * Missing: only the standard target appears. `t5` picks from `openTargetTypes` by `share`. The wait
 * after a target must count every hit it needs, so that `maxHitsPerSecond` holds for all types.
 */
export function spawnTarget(range: RangeState, content: Content): RangeState {
	const { maxTargets, targetScale } = AIM_MODES[range.mode];
	const type = content.targets.get('standard');
	if (range.spawnTicksLeft > 0 || range.targets.length >= maxTargets) return range;
	if (type?.id !== 'standard') return range;

	const bodyRadius = type.bodyRadius * targetScale;
	const headRadius = type.headRadius * targetScale;
	const base = {
		id: range.nextTargetId,
		type: type.id,
		bodyRadius,
		speed: 0,
		ageTicks: 0,
		lifeTicks: Math.round(type.seconds * TICKS_PER_SECOND),
		hitsLeft: 1,
		partnerId: null,
	};
	const { value: target, rng } =
		range.mode === 'lanes'
			? placeInLane(range, (lane, body) => ({ ...base, body, head: null, lane }))
			: placeAnywhere(range, bodyRadius, headRadius, (body) => ({
					...base,
					body,
					head: { center: { x: body.x, y: body.y - bodyRadius - headRadius }, radius: headRadius },
					lane: null,
				}));
	if (!target) return { ...range, rng };
	return {
		...range,
		rng,
		targets: [...range.targets, target],
		nextTargetId: range.nextTargetId + 1,
		spawnTicksLeft: Math.ceil((target.hitsLeft * TICKS_PER_SECOND) / RANGE.maxHitsPerSecond),
	};
}

/** Lane targets have no head, because a key can't choose between head and body. */
function placeInLane(
	{ rng, targets }: RangeState,
	create: (lane: number, body: Point) => Target,
): Roll<Target | null> {
	const free = Array.from({ length: LANES }, (_, lane) => lane).filter((lane) =>
		targets.every((target) => target.lane !== lane),
	);
	const roll = rollBetween(rng, 0, free.length);
	const lane = free[Math.floor(roll.value)];
	if (lane === undefined) return { value: null, rng };
	const body = { x: ((lane + 0.5) * RANGE_WIDTH) / LANES, y: RANGE_HEIGHT / 2 };
	return { value: create(lane, body), rng: roll.rng };
}

function placeAnywhere(
	{ rng, targets, mode }: RangeState,
	bodyRadius: number,
	headRadius: number,
	create: (body: Point) => Target,
): Roll<Target | null> {
	const { gap } = AIM_MODES[mode];
	const side = bodyRadius + RANGE.edgeGap;
	let next = rng;
	for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
		const x = rollBetween(next, side, RANGE_WIDTH - side);
		const y = rollBetween(x.rng, side + headRadius * 2, RANGE_HEIGHT - side);
		next = y.rng;
		const target = create({ x: x.value, y: y.value });
		if (targets.every((other) => isApart(target, other, gap))) return { value: target, rng: next };
	}
	return { value: null, rng: next };
}

function isApart(a: Target, b: Target, gap: number): boolean {
	return (
		Math.abs(a.body.x - b.body.x) >= a.bodyRadius + b.bodyRadius + gap ||
		topOf(a) >= b.body.y + b.bodyRadius + gap ||
		topOf(b) >= a.body.y + a.bodyRadius + gap
	);
}

function topOf({ body, bodyRadius, head }: Target): number {
	return head ? head.center.y - head.radius : body.y - bodyRadius;
}

function rollBetween(rng: RngState, min: number, max: number): Roll<number> {
	const roll = nextUint32(rng);
	return { value: min + (roll.value / 2 ** 32) * (max - min), rng: roll.rng };
}
