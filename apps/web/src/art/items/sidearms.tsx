import type { ReactNode } from 'react';

/** Pistols, drawn level around the origin with the muzzle on the right, then tilted. */
const TILT = 'translate(32 31) rotate(-14)';

export const SIDEARMS: Record<string, ReactNode> = {
	'launch-sidearm-blue': (
		<g transform={TILT}>
			<path className="art-line-steel" d="M-1 4v5q0 5 5 5h2q5 0 5-10" />
			<path className="art-steel" d="M-20-3H18V5H0L-5 23H-21L-16 5z" />
			<path className="art-main" d="M-12 7h7L-8 19h-8z" />
			<path className="art-silver" d="M-22-14H22l3 3v9H-22z" />
			<path className="art-line-dark" d="M-17-11v6M-13-11v6M-9-11v6" />
			<path className="art-dark" d="M3-12h9v4H3z" />
			<circle className="art-main" cx="17" cy="18" r="8" />
			<circle className="art-line-lit" cx="17" cy="18" r="4.8" />
			<path className="art-line-lit" d="M17 17v2" />
		</g>
	),
	'launch-sidearm-purple': (
		<g transform={TILT}>
			<path className="art-line-steel" d="M-4 5v4q0 5 5 5h1q5 0 5-10" />
			<path className="art-dark" d="M-22-12l-6-5 1 9 6 5z" />
			<path className="art-deep" d="M-20-6-4 0-7 9q-2 7 1 14l-14 3q-7-7-3-18z" />
			<path className="art-lit" d="M-6-15H29v9H-6z" />
			<path className="art-main" d="M-6-6H29v9H-6z" />
			<path className="art-main" d="M-21-12-14-17H2V6h-14l-9-7z" />
			<path className="art-dark" d="M24-13h5v5h-5zM24-4h5v5h-5z" />
			<circle className="art-lit" cx="-8" cy="-5" r="4" />
		</g>
	),
	'launch-sidearm-pink': (
		<g transform={TILT}>
			<path className="art-line-steel" d="M-1 4v5q0 5 5 5h2q5 0 5-10" />
			<path className="art-deep" d="M-20-4H20V5H0L-4 23H-21L-16 5z" />
			<path className="art-main" d="M-22-15H20l5 5v7H-22z" />
			<path className="art-white" d="m-13-13 4 4-4 4-4-4zM-1-13l4 4-4 4-4-4zM11-13l4 4-4 4-4-4z" />
			<circle className="art-white" cx="16" cy="16" r="10" />
			<circle className="art-chip-edge" cx="16" cy="16" r="7.5" />
			<circle className="art-lit" cx="16" cy="16" r="4" />
			<circle className="art-lit" cx="-12" cy="13" r="3.5" />
		</g>
	),
	'launch-sidearm-red': (
		<g transform={TILT}>
			<path className="art-line-steel" d="M-2 4v5q0 5 5 5h3q5 0 5-10" />
			<path className="art-silver" d="M-22-16l1-8 6 5 6-5 2 8z" />
			<path className="art-ink" d="M-21-4H22l-4 9H-1L-6 23H-23L-17 5z" />
			<path className="art-dark" d="M-24-16H25l4 6v7H-24z" />
			<path className="art-silver" d="M-24-16H25l2 3H-24z" />
			<path
				className="art-line-main"
				d="m-17-11-3 7M-12-11l-3 7M-7-11l-3 7M-2-11l-3 7M5-11 2-4M10-11 7-4M15-11l-3 7M20-11l-3 7"
			/>
			<path className="art-deep" d="M-12 8h6l-3 11h-7z" />
		</g>
	),
	'launch-sidearm-gold': (
		<g transform={TILT}>
			<path className="art-line-main" d="M-4 5v4q0 5 5 5h2q5 0 5-10" />
			<path className="art-main" d="M-22-15-20-26l6 5 5-7 5 7 6-5 2 11z" />
			<circle className="art-white" cx="-9" cy="-28" r="2" />
			<path className="art-deep" d="M-21-4H20l-3 8H-3L-6 23l-17 1 6-20z" />
			<path className="art-white" d="M-14 6h8L-9 20l-9 .5z" />
			<path className="art-main" d="M-24-15H28v5l-4 7H-24z" />
			<path className="art-line-ink" d="M-19-7q4-6 8 0t8 0 8 0 8 0" />
			<path className="art-lit" d="M18-15h10v4H18z" />
		</g>
	),
};
