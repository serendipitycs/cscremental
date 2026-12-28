import type { TargetType } from '@cscremental/content';
import type { Roll } from '../../rng.ts';
import { TICKS_PER_SECOND } from '../../time.ts';
import { LANE_RUNNER_Y, LANES, RANGE, RANGE_HEIGHT, RANGE_WIDTH } from '../numbers.ts';
import type { Target } from '../state.ts';
import {
	hasRoom,
	headOn,
	headRadiusOf,
	laneCenter,
	newTarget,
	rollBetween,
	type Room,
} from './place.ts';

type RunnerType = Extract<TargetType, { id: 'runner' }>;

/** Starts just outside the left or right edge. Null when it would run into another target. */
export function placeRunner(type: RunnerType, room: Room): Roll<Target | null> {
	const base = newTarget(type, room);
	const side = rollBetween(room.rng, -1, 1);
	const toRight = side.value < 0;
	const pace = (RANGE_WIDTH / type.seconds) * (room.mode === 'touch' ? type.touchSpeed : 1);
	const speed = toRight ? pace : -pace;

	if (room.mode === 'lanes') {
		// Two would meet when they come from opposite sides.
		if (room.targets.some((other) => other.speed !== 0)) return { value: null, rng: side.rng };
		const lane = toRight ? 0 : LANES - 1;
		const body = { x: laneCenter(lane), y: LANE_RUNNER_Y };
		return { value: { ...base, body, head: null, lane, speed }, rng: side.rng };
	}

	const headRadius = headRadiusOf(type, room);
	const edge = base.bodyRadius + RANGE.edgeGap;
	const y = rollBetween(side.rng, edge + headRadius * 2, RANGE_HEIGHT - edge);
	const body = { x: toRight ? -base.bodyRadius : RANGE_WIDTH + base.bodyRadius, y: y.value };
	const target = {
		...base,
		body,
		head: headOn(body, base.bodyRadius, headRadius),
		lane: null,
		speed,
		lifeTicks: Math.round(((RANGE_WIDTH + base.bodyRadius * 2) / pace) * TICKS_PER_SECOND),
	};
	return { value: hasRoom(target, room) ? target : null, rng: y.rng };
}

/** Moves a target to where it is at its age. In lanes, a runner jumps from one lane to the next. */
export function moveTarget(target: Target): Target {
	const { body, head, lane, speed, ageTicks } = target;
	if (speed === 0) return target;
	if (lane !== null) {
		const run = (Math.abs(speed) * ageTicks) / TICKS_PER_SECOND;
		const passed = Math.min(Math.floor((run / RANGE_WIDTH) * LANES), LANES - 1);
		const next = speed > 0 ? passed : LANES - 1 - passed;
		return { ...target, lane: next, body: { x: laneCenter(next), y: body.y } };
	}
	const x = body.x + speed / TICKS_PER_SECOND;
	return {
		...target,
		body: { x, y: body.y },
		head: head && { ...head, center: { x, y: head.center.y } },
	};
}
