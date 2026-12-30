import type { TargetProps } from './index.tsx';
import { StandardTarget } from './StandardTarget.tsx';

/** A standard target in the color of its pair. It gets a ring while hitting it completes the pair. */
export function PairTarget({ target, look, headScale }: TargetProps) {
	const { bodyRadius, head, partnerHit } = target;
	const top = head ? -bodyRadius - head.radius * 2 : -bodyRadius;
	return (
		<g className="target-pair">
			{partnerHit && (
				<rect
					className="target-ring"
					x={-bodyRadius * 1.3}
					y={top - bodyRadius * 0.25}
					width={bodyRadius * 2.6}
					height={bodyRadius * 1.5 - top}
					rx={bodyRadius * 0.4}
				/>
			)}
			<StandardTarget target={target} look={look} headScale={headScale} />
		</g>
	);
}
