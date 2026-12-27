import type { ReactNode } from 'react';

/** Rifles, drawn level around the origin with the muzzle on the right, then tilted to fit. */
const TILT = 'translate(32 32) rotate(-36) scale(0.9)';

export const PRIMARIES: Record<string, ReactNode> = {
	'launch-primary-blue': (
		<g transform={TILT}>
			<path className="art-steel" d="M18-5h19v5H18z" />
			<path className="art-dark" d="M-8 5h8l-4 14h-8z" />
			<path className="art-steel" d="M4 5h9l3 14H7z" />
			<path className="art-silver" d="M-37-6h16v11l-12 7h-4z" />
			<path className="art-main" d="M-22-9H20V6H-22z" />
			<path className="art-line-ink" d="M-19-5.5H-3M-19-1.5H-3M-19 2.5H-3" />
			<path className="art-white" d="m2-8 11-2 2 13L4 5z" />
			<path className="art-deep" d="m5-5 6-1 .7 4-6 1z" />
			<path className="art-steel" d="M-10-14H4v5h-14z" />
		</g>
	),
	'launch-primary-purple': (
		<g transform={TILT}>
			<path className="art-steel" d="M20-4h13v6H20z" />
			<path className="art-dark" d="M-14 7h8l-4 13h-8z" />
			<path className="art-deep" d="M-38-9h13V9h-9l-4 4z" />
			<path className="art-main" d="M-27-11H22V9H-27z" />
			<path className="art-line-lit" d="M27-9q5 8 0 16M33-12q6 11 0 22" />
			<circle className="art-ink" cx="-15" cy="-1" r="9" />
			<circle className="art-lit" cx="-15" cy="-1" r="4.5" />
			<circle className="art-ink" cx="3" cy="-1" r="9" />
			<circle className="art-lit" cx="3" cy="-1" r="4.5" />
			<circle className="art-ink" cx="16.5" cy="-1" r="5" />
			<circle className="art-lit" cx="16.5" cy="-1" r="2" />
		</g>
	),
	'launch-primary-pink': (
		<g transform={TILT}>
			<path className="art-line-silver" d="M-14-22H24M-10-28v12M0-27v10M10-26v8M20-25v6M2-22V-8" />
			<path className="art-steel" d="M18-4h20v4H18z" />
			<path className="art-dark" d="M-10 5h8l-4 14h-8z" />
			<path className="art-deep" d="M3 5h9l2 12H5z" />
			<path className="art-dark" d="M-37-7h16V6h-6l-10 6z" />
			<path className="art-ink" d="M-23-9H20V6H-23z" />
			<path
				className="art-lit"
				d="M-20-7h7v3h-7zM-10-7h12v3h-12zM5-7h5v3H5zM-20-2h4v3h-4zM-13-2h9v3h-9zM0-2h7v3H0zM10-2h7v3h-7z"
			/>
			<path className="art-line-main" d="M-32 7q4 12 12 4t8 6 10 2" />
		</g>
	),
	'launch-primary-red': (
		<g transform={TILT}>
			<path className="art-steel" d="M18-5h15v5H18z" />
			<path className="art-main" d="M31-8h7V3h-7z" />
			<path className="art-ink" d="M-10 5h9l-6 15h-8z" />
			<path className="art-ink" d="M3 5h10l6 14-9 2z" />
			<path className="art-dark" d="m-38-9 18 2V6l-9 1-9 7z" />
			<path className="art-dark" d="M-23-10-14-15H8l15 6V3L16 7H-23z" />
			<path className="art-steel" d="M-23-10-14-15H8l15 6z" />
			<path className="art-main" d="M8-20-15-1h12l-9 16L17-5H4z" />
			<path className="art-line-lit" d="M3-13-7-4H2" />
		</g>
	),
	'launch-primary-gold': (
		<g transform={TILT}>
			<path className="art-silver" d="M10-3h28v5H10z" />
			<path className="art-ink" d="M-14 6h8l-4 14h-8z" />
			<path className="art-deep" d="M-2 6H7l2 11H0z" />
			<path className="art-deep" d="M-38-7q10 4 17-1V7q-9-1-17 6z" />
			<path
				className="art-lit"
				d="M-15-22l3-3 3 3V-4h-6zM-8-26l3-3 3 3V-4h-6zM-1-22l3-3 3 3V-4h-6zM6-18l3-3 3 3V-4H6zM13-14l3-3 3 3V-4h-6z"
			/>
			<path className="art-main" d="M-23-8H22V7H-23z" />
			<path className="art-line-ink" d="M-12-14v3M-5-17v5M2-14v3M9-12v2" />
			<path className="art-white" d="M-18-4H14v6H-18z" />
			<path className="art-line-ink" d="M-12-4v4M-6-4v4M0-4v4M6-4v4" />
		</g>
	),
};
