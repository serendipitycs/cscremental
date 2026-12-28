import type { ReactNode } from 'react';

export interface HitEffect {
	readonly body: ReactNode;
	/** Larger than `body`, because a head hit pays more. */
	readonly head: ReactNode;
}

/** Copies of a shape in a circle around the hit. The angles are uneven on purpose. */
function Around({ angles, children }: { angles: readonly number[]; children: ReactNode }) {
	return angles.map((angle) => (
		<g key={angle} transform={`rotate(${angle})`}>
			{children}
		</g>
	));
}

const FEW = [20, 95, 160, 230, 310];
const MANY = [5, 48, 88, 140, 178, 225, 268, 320];

const SHARD = 'M-1-5.5 1.2-6.2 1.6-4 -.6-3.400z';
const BIG_SHARD = 'M-1.5-7.5 1.6-8.3 2-5.3 -.9-4.500z';
const DROP = 'M0-7.500Q1.5-5 0-4-1.5-5 0-7.500z';

/**
 * What flies off a target on a hit, around (0, 0) in range units. Each is drawn as it looks halfway,
 * because without motion it just stays like that for a moment.
 */
export const HIT_EFFECTS: Readonly<Record<string, HitEffect>> = {
	'long-noon-hit-sand': {
		body: (
			<>
				<g className="hit-burst hit-sand-cloud">
					<circle cx="-2.5" cy="-1" r="2.6" />
					<circle cx="2.4" cy="-1.8" r="2.2" />
					<circle cx=".5" cy="1.8" r="2.4" />
				</g>
				<path
					className="hit-fall hit-sand-grains"
					d="M-5 1v.1M-3 4v.1M1 5v.1M4 3v.1M6 0v.1M-1-5v.1"
				/>
			</>
		),
		head: (
			<>
				<g className="hit-burst hit-sand-cloud">
					<circle cx="-4" cy="-1" r="3.6" />
					<circle cx="4" cy="-2" r="3.2" />
					<circle cx="0" cy="3" r="3.5" />
					<circle cx="0" cy="-4.5" r="2.8" />
				</g>
				<path
					className="hit-fall hit-sand-grains"
					d="M-8 1v.1M-6 5v.1M-2 8v.1M3 7v.1M7 4v.1M9-1v.1M5-7v.1M-3-8v.1M-7-4v.1M0 5v.1"
				/>
			</>
		),
	},
	'long-noon-hit-water': {
		body: (
			<>
				<ellipse className="hit-burst hit-water-ring" rx="5" ry="2.2" cy="1.5" />
				<g className="hit-burst hit-water-drops">
					<Around angles={[-70, -30, 10, 50]}>
						<path d={DROP} />
					</Around>
				</g>
			</>
		),
		head: (
			<>
				<ellipse className="hit-burst hit-water-ring" rx="8" ry="3.5" cy="2" />
				<ellipse className="hit-burst hit-water-ring" rx="4.5" ry="2" cy="2" />
				<g className="hit-burst hit-water-drops">
					<Around angles={[-85, -52, -20, 12, 45, 78]}>
						<path d={DROP} transform="scale(1.3)" />
					</Around>
				</g>
			</>
		),
	},
	'long-noon-hit-flint': {
		body: (
			<g className="hit-burst">
				<path className="hit-flint-flash" d="M0-3 .8-.8 3 0 .8.8 0 3-.8.8-3 0-.8-.8z" />
				<g className="hit-flint-sparks">
					<Around angles={FEW}>
						<path d="M0-3.500V-6" />
					</Around>
				</g>
			</g>
		),
		head: (
			<g className="hit-burst">
				<path className="hit-flint-flash" d="M0-6 1.3-1.3 6 0 1.3 1.3 0 6-1.3 1.3-6 0-1.3-1.300z" />
				<g className="hit-flint-sparks">
					<Around angles={MANY}>
						<path d="M0-5V-8M.6-9.500V-10.3" />
					</Around>
				</g>
			</g>
		),
	},
	'long-noon-hit-courtyard': {
		body: (
			<g className="hit-burst hit-tiles">
				<Around angles={FEW}>
					<path d={SHARD} />
				</Around>
			</g>
		),
		head: (
			<g className="hit-burst hit-tiles">
				<Around angles={MANY}>
					<path d={BIG_SHARD} />
				</Around>
				<path className="hit-tiles-star" d="M0-4 1-1 4 0 1 1 0 4-1 1-4 0-1-1z" />
			</g>
		),
	},
};
