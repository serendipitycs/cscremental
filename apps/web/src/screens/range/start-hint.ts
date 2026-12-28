import type { AimMode } from '@cscremental/sim';

const HOW_TO: Readonly<Record<AimMode, string>> = {
	mouse: 'Click the targets. Heads pay double.',
	touch: 'Tap the targets. Heads pay double.',
	lanes: 'When a lane lights up, press its number or tap it.',
};

/** Shown below the range on a fresh save, so it never sits on a target. */
export function startHint(mode: AimMode): string {
	return HOW_TO[mode];
}
