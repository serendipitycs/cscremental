import type { Target } from '@cscremental/sim';
import { memo, type ComponentType } from 'react';
import { TARGET_LOOKS, type TargetLook } from '../../../art/tours/target-looks.tsx';
import { PairTarget } from './PairTarget.tsx';
import { PlateTarget } from './PlateTarget.tsx';
import { RunnerTarget } from './RunnerTarget.tsx';
import { StandardTarget } from './StandardTarget.tsx';

export interface TargetProps {
	readonly target: Target;
	/** The chosen target look, or null for the normal one. */
	readonly look: string | null;
	/** How much larger the drawn head is. 1 is the original size. */
	readonly headScale?: number;
}

/** A look without a drawing counts as the normal one. */
export function lookOf(look: string | null): TargetLook | null {
	return look !== null && Object.hasOwn(TARGET_LOOKS, look) ? TARGET_LOOKS[look]! : null;
}

/** The drawing of each target type, in range units with (0, 0) at the center of the body. */
const DRAWINGS: { readonly [Type in Target['type']]: ComponentType<TargetProps> } = {
	standard: StandardTarget,
	plate: PlateTarget,
	pair: PairTarget,
	runner: RunnerTarget,
};

export const TargetDrawing = memo(function TargetDrawing({
	target,
	look,
	headScale = 1,
}: TargetProps) {
	const Drawing = DRAWINGS[target.type];
	return (
		<g className={lookOf(look)?.className}>
			<Drawing target={target} look={look} headScale={headScale} />
		</g>
	);
});
