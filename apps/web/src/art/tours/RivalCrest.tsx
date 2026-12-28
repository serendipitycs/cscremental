import type { ReactNode } from 'react';
import './tours.css';

/** The rival of each season's Tour cup, on a 64 by 64 grid, by season ID. */
export const RIVAL_CRESTS: Readonly<Record<string, ReactNode>> = {
	'long-noon': (
		<>
			<path className="tour-shade" d="M4 4H60V36Q60 52 32 62 4 52 4 36z" />
			<path className="tour-clay" d="M8 8H56V35Q56 48 32 57 8 48 8 35z" />
			<circle className="tour-sand" cx="43" cy="20" r="7" />
			<path className="tour-stone" d="M8.5 40Q22 33 34 40T55.5 38Q52 49.5 32 57 12 49.5 8.5 40z" />
			<path
				className="tour-ink"
				d="M13 19q4-3 7 0l1 9q2 3 5 1 3-8 7-8t6 7q4 1 4 6l-1 12h-3l-1-9-5 1-1 8h-3l-1-8-6-1-2 9h-3l1-12q-5-4-5-13l-5-1z"
			/>
			<path className="tour-cream" d="M27 25h11v7H27z" />
			<path className="tour-line-shade" d="M32.5 25v7M27 28.500h11" strokeWidth="1" />
		</>
	),
};

/** Decorative, because the rival's name is always written beside it. */
export function RivalCrest({ seasonId }: { seasonId: string }) {
	if (!Object.hasOwn(RIVAL_CRESTS, seasonId)) return null;
	return (
		<svg className="rival-crest" viewBox="0 0 64 64" aria-hidden="true">
			{RIVAL_CRESTS[seasonId]}
		</svg>
	);
}
