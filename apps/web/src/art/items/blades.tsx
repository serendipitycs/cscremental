import type { ReactNode } from 'react';

/** Knives, drawn level around the origin with the tip on the right, then tilted. */
const TILT = 'translate(32 32) rotate(-42) scale(0.93)';

export const BLADES: Record<string, ReactNode> = {
	'launch-blade-blue': (
		<g transform={TILT}>
			<path className="art-silver" d="M4-6H29L38 5H4z" />
			<path className="art-line-ink" d="m13-5 4 9M21-5l4 9" />
			<path className="art-main" d="M-37-9H4l6 4V8H-32l-5-5z" />
			<path className="art-ink" d="M-20-4H3v5h-23z" />
			<path className="art-lit" d="M-9-7h8V4h-8z" />
			<path className="art-deep" d="M-37-9h9V8h-4l-5-5z" />
		</g>
	),
	'launch-blade-purple': (
		<g transform={TILT}>
			<path className="art-white" d="M-8-8H22L39 0 22 8H-8z" />
			<path className="art-lit" d="M-8 0H39L22 8H-8z" />
			<path className="art-main" d="M-8-8H9L5-4.5 14-2 6 1 11 4 3 8H-8z" />
			<path className="art-deep" d="M-34-5H-10V5H-34z" />
			<path className="art-line-lit" d="M-28-4v8M-22-4v8M-16-4v8" />
			<path className="art-main" d="M-13-14h6V13l-2 8-2-6-2 3z" />
			<path className="art-main" d="m-34-7 5 7-5 7-5-7z" />
		</g>
	),
	'launch-blade-pink': (
		<g transform={TILT}>
			<path className="art-glass" d="M-10-7Q4-15 17-8q9 4 21-5L31-1l8 7Q24 11 14 6 2 1-10 8z" />
			<path className="art-white" d="M-7-5Q5-12 16-6q7 3 13 1-9 5-17 1Q3-8-7-2z" />
			<path className="art-line-lit" d="M-6 4Q4-2 15 3q8 3 14 1" />
			<path className="art-steel" d="M-37-5q12 4 24-1V6q-12-4-24 1z" />
			<path className="art-main" d="m-14-11 6 4V8l-6 4z" />
			<circle className="art-main" cx="-36" cy="1" r="4" />
		</g>
	),
	'launch-blade-red': (
		<g transform={`${TILT} translate(-2 0) scale(0.93)`}>
			<path className="art-silver" d="M-10-13H35l3 4V13q-24 5-48-3z" />
			<path className="art-white" d="M-10 5Q14 13 38 8v5q-24 5-48-3z" />
			<circle className="art-ink" cx="31" cy="-7" r="2.5" />
			<path className="art-main" d="M-3-10H23V4H-3z" />
			<path className="art-digit" d="M10-6.5V-2M10 1v.1" />
			<path className="art-line-lit" d="M1-6h3M1-1h3M16-6h3M16-1h3" />
			<path className="art-dark" d="M-38-8h28v11h-24l-4-3z" />
			<path className="art-line-main" d="M-31-7v8M-24-7v8M-17-7v8" />
		</g>
	),
	'launch-blade-gold': (
		<>
			<circle className="art-lit" cx="27" cy="26" r="8.5" />
			<path className="art-line-main" d="M27 13V8M18 17l-4-4M14 26H9M18 35l-4 4M36 17l3-3" />
			<path className="art-main" d="M36 4Q61 14 57 34 53 50 32 51L28 45Q44 43 47 31 49 16 36 4z" />
			<path className="art-white" d="M36 4Q61 14 57 34 53 50 32 51 51 45 53 31 54 15 36 4z" />
			<path className="art-deep" d="M9 54 27 44l4 7-18 10z" />
			<path className="art-line-lit" d="m15 52 3 6M21 49l3 6" />
			<path className="art-main" d="m25 40 9 15-4 2-9-15z" />
			<circle className="art-main" cx="10" cy="58" r="4" />
		</>
	),
};
