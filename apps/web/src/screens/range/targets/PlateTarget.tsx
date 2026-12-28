import { lookOf, type TargetProps } from './index.tsx';

const RIVETS = [45, 135, 225, 315];
/** Where earlier hits left a dent, by how many hits it still takes. */
const DENTS = [
	{ x: 0.5, y: 0.42, from: 2 },
	{ x: -0.52, y: -0.38, from: 1 },
];

/** A round steel plate. The marks in the middle count the hits it still takes. */
export function PlateTarget({ target, look }: TargetProps) {
	const drawing = lookOf(look);
	const { bodyRadius, hitsLeft } = target;
	return (
		<g transform={`scale(${bodyRadius})`}>
			<circle className="target-shadow" r="1" cx=".1" cy=".13" />
			<circle className={drawing ? 'target-body' : 'target-body target-steel'} r="1" />
			{drawing?.plate ?? <circle className="target-rim" r=".8" />}
			{RIVETS.map((angle) => (
				<circle
					key={angle}
					className="target-rivet"
					r=".06"
					cx=".9"
					transform={`rotate(${angle})`}
				/>
			))}
			{DENTS.map(
				({ x, y, from }) =>
					hitsLeft <= from && (
						<path
							key={from}
							className="target-dent"
							d="M0-.2 .06-.06.2 0 .06.06 0 .2-.06.06-.2 0-.06-.06z"
							transform={`translate(${x} ${y})`}
						/>
					),
			)}
			{Array.from({ length: hitsLeft }, (_, index) => (
				<rect
					key={index}
					className="target-hits"
					x={(index - (hitsLeft - 1) / 2) * 0.3 - 0.09}
					y="-.26"
					width=".18"
					height=".52"
				/>
			))}
		</g>
	);
}
