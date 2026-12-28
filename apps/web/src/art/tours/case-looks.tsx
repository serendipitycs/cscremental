import type { ReactNode } from 'react';

interface CaseLook {
	readonly className: string;
	/** On the lid, instead of the usual stencil. It moves with the lid. */
	readonly lid: ReactNode;
	readonly front: ReactNode;
}

const STARS = [44, 68, 92, 148, 172, 196];

/** Cases with their own look. The five lamps and the shape stay, so every case opens the same way. */
export const CASE_LOOKS: Readonly<Record<string, CaseLook>> = {
	'long-noon-case': {
		className: 'case-long-noon',
		lid: (
			<>
				<path className="case-tiles" d="M26 60H214V78H26z" />
				<g className="case-tile-stars">
					{STARS.map((x) => (
						<path key={x} d={`M${x} 62l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} />
					))}
				</g>
				<circle className="case-sun-disc" cx="120" cy="58" r="21" />
				<circle className="case-sun" cx="120" cy="58" r="9" />
				<path
					className="case-sun-rays"
					d="M120 45v-4M120 71v4M107 58h-4M133 58h4M110.8 48.800l-2.8-2.800M129.2 48.800l2.8-2.800M110.8 67.200l-2.8 2.800M129.2 67.200l2.8 2.8"
				/>
			</>
		),
		front: (
			<path
				className="case-carving"
				d="m48 156 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6 6 6"
			/>
		),
	},
};
