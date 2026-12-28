import {
	LANES,
	RANGE_HEIGHT,
	RANGE_WIDTH,
	type Aim,
	type AimMode,
	type Point,
} from '@cscremental/sim';

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Turns a place on the page into an aim, or null outside the range. */
export function aimFrom(box: Box, clientX: number, clientY: number, mode: AimMode): Aim | null {
	const x = ((clientX - box.left) / box.width) * RANGE_WIDTH;
	const y = ((clientY - box.top) / box.height) * RANGE_HEIGHT;
	if (!(x >= 0 && x < RANGE_WIDTH && y >= 0 && y < RANGE_HEIGHT)) return null;
	return mode === 'lanes' ? { lane: Math.floor((x / RANGE_WIDTH) * LANES) } : { x, y };
}

/** Where to draw a shot. A shot at a lane goes to the middle of it. */
export function pointOf(aim: Aim): Point {
	if (!('lane' in aim)) return aim;
	return { x: ((aim.lane + 0.5) / LANES) * RANGE_WIDTH, y: RANGE_HEIGHT / 2 };
}

/** `code` names the key by position, so the number row also works on keyboards that need Shift. */
export function laneOfKey(code: string): number | null {
	const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
	return digit !== undefined && Number(digit) <= LANES ? Number(digit) - 1 : null;
}

export const isSameLane = (a: Aim | undefined, b: Aim | null): boolean =>
	!!a && !!b && 'lane' in a && 'lane' in b && a.lane === b.lane;
