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

export const TargetDrawing = memo(function TargetDrawing({ target, look }: TargetProps) {
	const Drawing = DRAWINGS[target.type];
	return (
		<g
			className={[lookOf(look)?.className, target.bonus && 'target-bonus']
				.filter(Boolean)
				.join(' ')}
		>
			<Drawing target={target} look={look} />
		</g>
	);
});
