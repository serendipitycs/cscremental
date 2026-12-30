import { lookOf, type TargetProps } from './index.tsx';

/**
 * The rules count hits by circles. Every corner stays inside a circle of radius 1, because a shot at
 * something the player sees must never miss. Hitbox makes the circle of the head larger, but not the
 * drawing, so it forgives shots that just miss.
 */
const BODY = 'M-.2-.98H.2L.5-.8.86-.5.99-.08.7.71.4.91H-.4L-.7.71-.99-.08-.86-.5-.5-.8z';
const HEAD = 'M-.45-.89H.45L.9-.43V.4L.3.95H-.3L-.9.4V-.43z';
/** The looks are drawn for a slightly larger body. */
const LOOK_SCALE = 0.9;

export function StandardTarget({ target, look }: TargetProps) {
	const drawing = lookOf(look);
	const { body, bodyRadius, head } = target;
	return (
		<>
			<g transform={`scale(${bodyRadius})`}>
				<path className="target-shadow" d={BODY} transform="translate(.16 .2)" />
				<path className="target-body" d={BODY} />
				{drawing ? (
					<g transform={`scale(${LOOK_SCALE})`}>{drawing.body}</g>
				) : (
					<path className="target-mark" d="M-.34 0H.34M0-.34V.34" />
				)}
			</g>
			{head && (
				<g
					transform={`translate(${head.center.x - body.x} ${head.center.y - body.y}) scale(${head.radius})`}
				>
					<path className="target-shadow" d={HEAD} transform="translate(.35 .45)" />
					<path className="target-head" d={HEAD} />
				</g>
			)}
		</>
	);
}
