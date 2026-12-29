import { lookOf, type TargetProps } from './index.tsx';

/** Both shapes roughly fill a circle of radius 1, because the rules count hits by circles. */
const BODY = 'M-.36-1H.36L.5-.8.98-.5 1.04-.08.74.78.4 1H-.4L-.74.78-1.04-.08-.98-.5-.5-.8z';
const HEAD = 'M-.5-.98H.5L.98-.45V.35L.55.98H-.55L-.98.35V-.45z';

export function StandardTarget({ target, look, headScale = 1 }: TargetProps) {
	const drawing = lookOf(look);
	const { body, bodyRadius, head } = target;
	return (
		<>
			<g transform={`scale(${bodyRadius})`}>
				<path className="target-shadow" d={BODY} transform="translate(.16 .2)" />
				<path className="target-body" d={BODY} />
				{drawing?.body ?? <path className="target-mark" d="M-.34 0H.34M0-.34V.34" />}
			</g>
			{head && (
				<g
					transform={`translate(${head.center.x - body.x} ${head.center.y - body.y}) scale(${head.radius * headScale})`}
				>
					<path className="target-shadow" d={HEAD} transform="translate(.35 .45)" />
					<path className="target-head" d={HEAD} />
				</g>
			)}
		</>
	);
}
