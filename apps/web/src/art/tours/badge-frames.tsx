import type { ReactNode } from 'react';

const RIM = 'M9.5 3.500h43v43l-6.5 6.500H3.500V9.500z';
const JOINTS = 'M20 1v5M36 1v5M50 14h5M50 32h5M1 22h5M1 38h5M16 50v5M32 50v5';
const TILES = [9, 17, 25, 33, 41];

/**
 * What a badge frame adds around a recruit's picture, on the 56 by 64 grid of `Badge`. It stays
 * within 8 units of the edge and above the rank bars, so the picture and the rank stay readable.
 */
export const BADGE_FRAMES: Readonly<Record<string, ReactNode>> = {
	'long-noon-frame-rope': (
		<>
			<path className="tour-outline" d={RIM} strokeWidth="6.5" />
			<path className="tour-line-sand" d={RIM} strokeWidth="4.5" />
			<path className="tour-line-wood" d={RIM} strokeWidth="4.5" strokeDasharray="1.2 3" />
			<path className="tour-wood" d="M5 5.5 9.5 1 14 5.5 5.5 14 1 9.500z" />
			<path className="tour-wood" d="M46 1h9v9h-3l-6-6zM1 46h9v9H1zM55 43v5l-7 7h-5v-3l9-9z" />
			<path className="tour-line-sand" d="m4 9.5 5.5-5.500M49 7l3-3M4 52l3-3M47 51l4-4" />
		</>
	),
	'long-noon-frame-stone': (
		<>
			<path className="tour-outline" d={RIM} strokeWidth="7" />
			<path className="tour-line-stone" d={RIM} strokeWidth="5.2" />
			<path className="tour-line-shade" d={JOINTS} strokeWidth="1.2" />
			<path className="tour-line-sand" d="M9 2H54" strokeWidth="1.2" />
			<path className="tour-sand" d="M22 0H34L31.5 9h-7z" />
			<circle className="tour-shade" cx="28" cy="4.2" r="1.8" />
			<path className="tour-line-shade" d="m44 3 3 4-2 2M3 28l3 2-1 4" strokeWidth=".8" />
		</>
	),
	'long-noon-frame-awning': (
		<>
			<path className="tour-line-wood" d="M3.5 10V53M52.5 10V47" strokeWidth="3" />
			<path className="tour-stone" d="M1 50H52l-5 5H1z" />
			<path className="tour-line-shade" d="M10 52.500H42" strokeWidth="1" strokeDasharray="3 3" />
			<path
				className="tour-clay"
				d="M7 0H49L56 7.500a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0z"
			/>
			<path
				className="tour-cream"
				d="M13 0h6l-3 7.500a4 4 0 0 1-8 0zM25 0h6l1 7.500a4 4 0 0 1-8 0zM37 0h6l5 7.500a4 4 0 0 1-8 0z"
			/>
		</>
	),
	'long-noon-frame-courtyard': (
		<>
			<path className="tour-outline" d={RIM} strokeWidth="7" />
			<path className="tour-line-tile" d={RIM} strokeWidth="5.2" />
			<g className="tour-cream">
				{TILES.map((at) => (
					<g key={at}>
						<path d={`M${at + 4} 1.500l2 2-2 2-2-2z`} />
						<path d={`M3.5 ${at + 3}l2 2-2 2-2-2zM52.5 ${at - 1}l2 2-2 2-2-2z`} />
						<path d={`M${at - 1} 51l2 2-2 2-2-2z`} />
					</g>
				))}
			</g>
			<path className="tour-sand" d="M28-1 34 5 28 11 22 5z" />
			<circle className="tour-tile" cx="28" cy="5" r="2.2" />
		</>
	),
};
