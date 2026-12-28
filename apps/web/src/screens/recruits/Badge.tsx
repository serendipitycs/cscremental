import { RANKS, type Rank, type SeatId } from '@cscremental/sim';
import type { ReactNode } from 'react';
import { BADGE_FRAMES } from '../../art/tours/badge-frames.tsx';
import '../../art/tours/tours.css';
import { badgeLook, type BadgeLook } from './badge-look.ts';

const SHAPES: Readonly<Record<BadgeLook['shape'], ReactNode>> = {
	shield: <path d="M10 10h36v18c0 9-7 15-18 19-11-4-18-10-18-19z" />,
	hexagon: <path d="m28 7 19 10.5v21L28 49 9 38.5v-21z" />,
	circle: <circle cx="28" cy="28" r="20" />,
	diamond: <path d="m28 5 23 23-23 23L5 28z" />,
	block: <path d="M17 9h30v30l-8 8H9V17z" />,
	pennant: <path d="M10 8h36v38l-18-7-18 7z" />,
};

/** Original line icons on a 24 by 24 grid, one per role. */
const ROLES: Readonly<Record<SeatId, ReactNode>> = {
	entry: <path d="M13 3h7v18h-7M3 12h11M10 7.5l4.5 4.5-4.5 4.5" />,
	support: <path d="M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z" />,
	rifler: <path d="M4 20 20 4M14.5 4H20v5.5M4 4l5.5 5.5M14.5 14.5 20 20" />,
	sniper: (
		<>
			<circle cx="12" cy="12" r="8" />
			<path d="M12 4v5M12 15v5M4 12h5M15 12h5" />
		</>
	),
	leader: <path d="M3.5 18.5h17M4 15 3 6l5.5 4L12 4l3.5 6L21 6l-1 9z" />,
};

export function RoleIcon({ seat }: { seat: SeatId }) {
	return (
		<svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
			{ROLES[seat]}
		</svg>
	);
}

interface Props {
	readonly aliasId: string;
	readonly seat: SeatId;
	readonly rank: Rank;
	/** The chosen badge frame, or null for the normal one. */
	readonly frame: string | null;
}

/**
 * A recruit's generated picture. It gains a bar with each rank, and the normal frame gets brighter
 * too, so it works without color. It is decorative, because the name, role and rank are always written beside it.
 */
export function Badge({ aliasId, seat, rank, frame }: Props) {
	const { shape, field, trim } = badgeLook(aliasId);
	const bars = RANKS.indexOf(rank);
	const drawnFrame = frame !== null && Object.hasOwn(BADGE_FRAMES, frame) && BADGE_FRAMES[frame];
	return (
		<svg className={`badge badge-${rank.id}`} viewBox="0 0 56 64" aria-hidden="true">
			<path className={drawnFrame ? 'badge-ground' : 'badge-frame'} d="M8 1h47v47l-7 7H1V8z" />
			{drawnFrame}
			<g fill={field} stroke={trim} strokeWidth="2" strokeLinejoin="round">
				<g transform="translate(5.6 5.6) scale(.8)">{SHAPES[shape]}</g>
			</g>
			<g
				transform="translate(17.2 16.7) scale(.9)"
				fill="none"
				stroke={trim}
				strokeWidth="1.9"
				strokeLinejoin="round"
				strokeLinecap="round"
			>
				{ROLES[seat]}
			</g>
			{Array.from({ length: bars }, (_, bar) => (
				<path key={bar} className="badge-bar" d={`M${1 + bar * 11} 60.5h8`} />
			))}
		</svg>
	);
}
