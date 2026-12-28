import { LANES, RANGE_HEIGHT, RANGE_WIDTH } from '@cscremental/sim';
import { memo } from 'react';
import { RANGE_BACKDROPS } from '../../art/tours/range-backdrops.tsx';

const FLOOR = 87;
const FLOOR_LINES = [-60, -25, 10, 45, 80, 115, 150, 185, 220];

/** An original drawing of the range, seen from the front so that targets fit anywhere on it. */
export const Backdrop = memo(function Backdrop({ look }: { look: string | null }) {
	const scene =
		look !== null && Object.hasOwn(RANGE_BACKDROPS, look) ? RANGE_BACKDROPS[look] : null;
	return (
		<>
			<defs>
				<linearGradient id="range-wall" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#36464f" />
					<stop offset="1" stopColor="#1d272e" />
				</linearGradient>
				<linearGradient id="range-floor" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#1a232a" />
					<stop offset="1" stopColor="#0b0f13" />
				</linearGradient>
				<radialGradient id="range-light" cx="0.5" cy="0" r="0.75">
					<stop offset="0" stopColor="#e8ffd0" stopOpacity="0.3" />
					<stop offset="1" stopColor="#e8ffd0" stopOpacity="0" />
				</radialGradient>
				<radialGradient id="range-edge" r="0.72">
					<stop offset="0.6" stopColor="#070a0d" stopOpacity="0" />
					<stop offset="1" stopColor="#070a0d" stopOpacity="0.6" />
				</radialGradient>
				<linearGradient id="target-plate" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#c3d2da" />
					<stop offset="1" stopColor="#6d818d" />
				</linearGradient>
				<linearGradient id="target-steel" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#8fa2ae" />
					<stop offset="0.5" stopColor="#5d707c" />
					<stop offset="1" stopColor="#465762" />
				</linearGradient>
			</defs>
			{scene ?? <Hall />}
			<path d={`M0 0H${RANGE_WIDTH}V${RANGE_HEIGHT}H0z`} fill="url(#range-edge)" />
		</>
	);
});

const LANE_WIDTH = RANGE_WIDTH / LANES;

/** A lane lights up while it has a target, so nobody has to find the target itself. */
export function Lanes({ lit }: { lit: ReadonlySet<number | null> }) {
	return Array.from({ length: LANES }, (_, lane) => (
		<rect
			key={lane}
			className={lit.has(lane) ? 'range-lane range-lane-lit' : 'range-lane'}
			x={lane * LANE_WIDTH + 0.5}
			y="0.5"
			width={LANE_WIDTH - 1}
			height={RANGE_HEIGHT - 1}
		/>
	));
}

/** The normal look. It uses the gradients of `Backdrop`. */
function Hall() {
	return (
		<>
			<path d={`M0 0H${RANGE_WIDTH}V${FLOOR}H0z`} fill="url(#range-wall)" />
			<path
				d="M32 0V87M64 0V87M96 0V87M128 0V87M0 30H160M0 60H160"
				stroke="#0b0f13"
				strokeOpacity="0.32"
				strokeWidth="0.5"
			/>
			<path d="M42 0H70L67 2.5H45zM90 0H118L115 2.5H93z" fill="#f3ffe2" opacity="0.85" />
			<path d={`M0 ${FLOOR}H${RANGE_WIDTH}V${RANGE_HEIGHT}H0z`} fill="url(#range-floor)" />
			<g stroke="#b6ec5a" strokeOpacity="0.28" strokeWidth="0.4">
				{FLOOR_LINES.map((x) => (
					<path key={x} d={`M${80 + (x - 80) * 0.8} ${FLOOR}L${x} ${RANGE_HEIGHT}`} />
				))}
				<path d={`M0 ${FLOOR}H${RANGE_WIDTH}`} />
			</g>
			<path d={`M0 0H${RANGE_WIDTH}V${RANGE_HEIGHT}H0z`} fill="url(#range-light)" />
		</>
	);
}
