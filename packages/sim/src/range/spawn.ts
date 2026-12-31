import type { Content, TargetType } from '@cscremental/content';
import type { RngState, Roll } from '../rng.ts';
import type { GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { bonusBotChance, openTargetTypes, rangeTargetLimit } from './index.ts';
import { RANGE } from './numbers.ts';
import type { RangeState, Target } from './state.ts';
import { placeStill, rollBetween, type Room } from './targets/place.ts';
import { placeRunner } from './targets/runner.ts';

/** Adds a target, or both halves of a pair, when one is due and there is room for it. */
export function spawnTarget(state: GameState, content: Content): RangeState {
	const { range } = state.session;
	const maxTargets = rangeTargetLimit(state, content, range.mode);
	if (range.spawnTicksLeft > 0 || range.targets.length >= maxTargets) return range;

	// A pair needs two places. Until Targets opens a second one, other types still come.
	const open = openTargetTypes(state, content).filter(
		(type) => type.id !== 'pair' || maxTargets >= 2,
	);
	const { value: type, rng } = nextType(range, open);
	if (!type) return range;
	// Without room, the same type tries again. Rolling a new one would favor those that need less.
	const waiting = { ...range, rng, nextType: type.id };
	if (range.targets.length + (type.id === 'pair' ? 2 : 1) > maxTargets) return waiting;

	const placed = place(type, waiting);
	if (!placed.value) return { ...waiting, rng: placed.rng };
	const marked = markBonus(placed.value, bonusBotChance(state, content), placed.rng);
	const hits = marked.value.reduce((sum, { hitsLeft }) => sum + hitsLeft, 0);
	return {
		...range,
		rng: marked.rng,
		targets: [...range.targets, ...marked.value],
		nextTargetId: range.nextTargetId + marked.value.length,
		nextType: null,
		spawnTicksLeft: Math.ceil((hits * TICKS_PER_SECOND) / RANGE.maxHitsPerSecond),
	};
}

/** Rolls only when Bonus is owned, so a run without it keeps the targets it had. */
function markBonus(
	targets: readonly Target[],
	chance: number,
	rng: RngState,
): Roll<readonly Target[]> {
	if (chance <= 0) return { value: targets, rng };
	let next = rng;
	const marked = targets.map((target) => {
		if (target.type === 'plate') return target;
		const roll = rollBetween(next, 0, 1);
		next = roll.rng;
		return roll.value < chance ? { ...target, bonus: true } : target;
	});
	return { value: marked, rng: next };
}

/** Rolls only when there is a choice, so runs without other types keep the targets they had. */
function nextType(
	{ rng, nextType }: RangeState,
	open: readonly TargetType[],
): Roll<TargetType | undefined> {
	const waiting = open.find(({ id }) => id === nextType);
	const standard = open.find(({ id }) => id === 'standard');
	if (waiting || open.length <= 1) return { value: waiting ?? standard, rng };

	const roll = rollBetween(rng, 0, 1);
	let left = roll.value;
	for (const type of open) {
		if (type.id === 'standard') continue;
		left -= type.share;
		if (left < 0) return { value: type, rng: roll.rng };
	}
	return { value: standard, rng: roll.rng };
}

function place(type: TargetType, room: Room): Roll<readonly Target[] | null> {
	if (type.id === 'pair') return placePair(type, room);
	const { value, rng } = type.id === 'runner' ? placeRunner(type, room) : placeStill(type, room);
	return { value: value && [value], rng };
}

function placePair(type: TargetType, room: Room): Roll<readonly Target[] | null> {
	const { value: first, rng } = placeStill(type, room);
	if (!first) return { value: null, rng };
	const { value: second, rng: next } = placeStill(type, {
		...room,
		rng,
		targets: [...room.targets, first],
		nextTargetId: first.id + 1,
	});
	if (!second) return { value: null, rng: next };
	const pair = [
		{ ...first, partnerId: second.id },
		{ ...second, partnerId: first.id },
	];
	return { value: pair, rng: next };
}
