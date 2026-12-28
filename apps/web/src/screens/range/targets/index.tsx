import type { Target } from '@cscremental/sim';
import { memo, type ComponentType } from 'react';
import { PairTarget } from './PairTarget.tsx';
import { PlateTarget } from './PlateTarget.tsx';
import { RunnerTarget } from './RunnerTarget.tsx';
import { StandardTarget } from './StandardTarget.tsx';

export interface TargetProps {
	readonly target: Target;
}

/** The drawing of each target type, in range units with (0, 0) at the center of the body. */
const DRAWINGS: { readonly [Type in Target['type']]: ComponentType<TargetProps> } = {
	standard: StandardTarget,
	plate: PlateTarget,
	pair: PairTarget,
	runner: RunnerTarget,
};

export const TargetDrawing = memo(function TargetDrawing({ target }: TargetProps) {
	const Drawing = DRAWINGS[target.type];
	return <Drawing target={target} />;
});
