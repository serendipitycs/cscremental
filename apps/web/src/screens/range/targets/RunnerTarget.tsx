import type { TargetProps } from './index.tsx';
import { StandardTarget } from './StandardTarget.tsx';

/** The lines trail behind it, so its direction shows without motion too. */
export function RunnerTarget({ target, look, headScale }: TargetProps) {
	const { bodyRadius, speed } = target;
	return (
		<g className="target-runner">
			<path
				className="target-trail"
				d="M-1.35-.55H-2.2M-1.35 0H-2.7M-1.35.55H-2.2"
				transform={`scale(${speed < 0 ? -bodyRadius : bodyRadius} ${bodyRadius})`}
			/>
			<StandardTarget target={target} look={look} headScale={headScale} />
		</g>
	);
}
