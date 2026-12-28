import type { Target } from '@cscremental/sim';
import { memo, type ComponentType } from 'react';
import { StandardTarget } from './StandardTarget.tsx';

export interface TargetProps {
	readonly target: Target;
}

/**
 * The drawing of each target type, in range units with (0, 0) at the center of the body. A type
 * without its own looks like the standard target, so the range always shows what can be hit.
 */
const DRAWINGS: { readonly [Type in Target['type']]?: ComponentType<TargetProps> } = {
	standard: StandardTarget,
};

export const TargetDrawing = memo(function TargetDrawing({ target }: TargetProps) {
	const Drawing = DRAWINGS[target.type] ?? StandardTarget;
	return <Drawing target={target} />;
});
