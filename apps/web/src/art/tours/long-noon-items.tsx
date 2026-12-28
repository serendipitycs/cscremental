import type { ReactNode } from 'react';
import { FINGERS, PALM } from '../items/gloves.tsx';

/** Drawn level around the origin and pointing right, then tilted, like the launch items. */
const PISTOL = 'translate(32 28) rotate(-14)';
const RIFLE = 'translate(32 34) rotate(-30) scale(0.88)';
const KNIFE = 'translate(32 32) rotate(-42) scale(0.93)';

/** An eight-pointed star around the origin, 12 wide. */
const STAR =
	'M0-6 1.8-4.2H4.2V-1.8L6 0 4.2 1.8V4.2H1.8L0 6-1.8 4.2H-4.2V1.8L-6 0-4.2-1.8V-4.2H-1.8z';

/** The items of Long Noon: sand, sun-bleached stone and teal tiles around the rarity color. */
export const LONG_NOON_ITEMS: Record<string, ReactNode> = {
	'long-noon-sidearm-blue': (
		<>
			<path className="art-sand" d="M8 61q7-1 11-6 5-4 10 0 5 5 13 6z" />
			<g transform={PISTOL}>
				<path className="art-line-steel" d="M-1 4v5q0 5 5 5h2q5 0 5-10" />
				<path className="art-main" d="M-20-4H20V5H0L-5 21H-21L-16 5z" />
				<path className="art-deep" d="M-12 8h7L-8 18h-8z" />
				<path className="art-sand" d="M-22-15H21l4 4v8H-22z" />
				<path className="art-stone" d="M-22-7H25v4H-22z" />
				<path className="art-line-ink" d="M-17-12v5M-13-12v5M-9-12v5" />
				<path className="art-ink" d="M2-13h9v4H2z" />
			</g>
			<path className="art-line-sand" d="M24 50v.1M27 53v.1M55 26v4M55 34v.1M56 39v.1" />
		</>
	),
	'long-noon-sidearm-pink': (
		<>
			<g transform={PISTOL}>
				<path className="art-line-steel" d="M-1 5v5q0 5 5 5h2q5 0 5-10" />
				<path className="art-deep" d="M-20-2H18V6H0L-4 24H-21L-16 6z" />
				<path className="art-main" d="M-22-10H27V1H-22z" />
				<path className="art-lit" d="M7-10H27V-6H7z" />
				<path className="art-line-ink" d="M11-3v2M16-3v2M21-3v2" />
				<circle className="art-sand" cx="-12" cy="14" r="3.5" />
			</g>
			<path className="art-white" d="m24 2 13 5-1 14-14-3-5-9z" />
			<path className="art-glass" d="m17 9 13 5 7-7M30 14l6 7-14-3-5-9z" />
			<path
				className="art-white"
				d="M20 19q4 7 0 8-4-1 0-8zM52 38q5 8 0 10-5-2 0-10zM45 46q3 6 0 7-3-1 0-7z"
			/>
		</>
	),
	'long-noon-primary-purple': (
		<g transform={RIFLE}>
			<path className="art-line-sand" d="M-17-8v-13M19-8v-13" />
			<path className="art-steel" d="M20-4h17v5H20z" />
			<path className="art-ink" d="M-11 6h8l-4 14h-8z" />
			<path className="art-stone" d="M5 6h9l2 12H8z" />
			<path className="art-sand" d="M-38-6h17V7h-6l-11 6z" />
			<path className="art-deep" d="M-23-9H22V7H-23z" />
			<path className="art-line-lit" d="M-18-3H0M-18 2h9" />
			<path className="art-main" d="M-20-33H22l6 13H-26z" />
			<path className="art-white" d="M-11.6-33h8.400l-1.2 13h-10.800zM5.2-33h8.400l3.6 13H6.400z" />
			<path
				className="art-main"
				d="M-26-20h10.800a5.4 5.4 0 0 1-10.8 0zM-4.4-20H6.400a5.4 5.4 0 0 1-10.8 0zM17.2-20H28a5.4 5.4 0 0 1-10.8 0z"
			/>
			<path
				className="art-white"
				d="M-15.2-20h10.800a5.4 5.4 0 0 1-10.8 0zM6.4-20h10.800a5.4 5.4 0 0 1-10.8 0z"
			/>
		</g>
	),
	'long-noon-primary-red': (
		<g transform={RIFLE}>
			<path className="art-ink" d="M-10 5h8l-4 14h-8z" />
			<path className="art-dark" d="M4 5h9l5 13-9 2z" />
			<path className="art-deep" d="M-14-8-38-24q0 12 8 17-7 0-10-3 1 11 12 13-5 2-9 1 7 9 23 4z" />
			<path className="art-main" d="M-12-10-30-28q0 11 7 18-7-1-10-4 3 12 14 15l7 4z" />
			<path className="art-dark" d="M-20-8H18V6H-20z" />
			<path className="art-line-main" d="M-15-3H4M-15 1.500H-2" />
			<path className="art-steel" d="M27-4h11v5H27z" />
			<path className="art-white" d="M11-9q3 3 8 3l4 12H10z" />
			<path className="art-main" d="M13-8q0-10 10-10 9 0 10 9l-6 3q-10 2-14-2z" />
			<path className="art-sand" d="M30-14q9 0 9 10-1 4-4 5 1-7-7-8z" />
			<circle className="art-ink" cx="25" cy="-12" r="1.8" />
		</g>
	),
	'long-noon-gloves-blue': (
		<>
			<path className="art-main" d={FINGERS} />
			<path className="art-main" d={PALM} />
			<path className="art-sand" d="M22 45H48V60H22z" />
			<path className="art-line-tile" d="M22.5 52.500H47.5" />
			<path className="art-line-ink" d="M26 18v5M34 15v7M42 17v6" />
			<path className="art-rope-edge" d="M24 34q4-6 8 0t8 0 6-3" />
			<path className="art-line-white art-cream" d="M24 34q4-6 8 0t8 0 6-3" />
			<circle className="art-white" cx="14" cy="31" r="2.5" />
			<path className="art-lit" d="M52 4h9l-1.5 14h-6zM53.5 18h6v4h-6z" />
		</>
	),
	'long-noon-gloves-red': (
		<>
			<path
				className="art-sand"
				d="M13 62q-6-10 3-18 0 5 3 6-1-9 7-14-1 8 5 11 1-6 5-8 0 7 5 9 1-3 0-5 8 9 1 19z"
			/>
			<g transform="translate(-1 -3)">
				<path className="art-main" d={FINGERS} />
				<path className="art-main" d={PALM} />
				<path
					className="art-lit"
					d="M18 13a4 4 0 0 1 8 0v6h-8zM26 9a4 4 0 0 1 8 0v6h-8zM34 11a4 4 0 0 1 8 0v6h-8zM42 17a4 4 0 0 1 8 0v5h-8z"
				/>
				<path className="art-line-ink" d="m30 24 3 5-4 4 5 5M45 29l-4 4 2 4M20 33l4 3" />
				<path className="art-stone" d="M20 46H50V56H20z" />
				<path className="art-line-tile" d="m23 53 4-4 4 4 4-4 4 4 4-4 4 4" />
			</g>
		</>
	),
	'long-noon-blade-pink': (
		<g transform={KNIFE}>
			<path
				className="art-line-sand"
				d="M4-8 2-14M13-9V-15M22-8l3-6M31-4l5-4M2 8 0 14M12 9v6M22 8l3 6M31 4l5 4"
			/>
			<path className="art-main" d="M-9-7Q12-13 28-7q11 4 11 7T28 7Q12 13-9 7z" />
			<path className="art-line-lit" d="M-4-3Q14-7 30-2M-4 3Q14 7 30 2" />
			<path className="art-sand" d="M-38-7h26V7h-26z" />
			<path className="art-line-ink" d="M-32-3v6M-26-3v6M-20-3v6" />
			<g className="art-lit">
				<path d="M-11 0q-9-8-3-14 7 2 3 14z" />
				<path d="M-11 0q-9 8-3 14 7-2 3-14z" />
				<path d="M-11 0q8-10 13-5 0 6-13 5z" />
				<path d="M-11 0q8 10 13 5 0-6-13-5z" />
				<path d="M-11 0q-11-4-14 0 3 4 14 0z" />
			</g>
			<circle className="art-white" cx="-11" cy="0" r="3.5" />
		</g>
	),
	'long-noon-blade-gold': (
		<g transform={KNIFE}>
			<path className="art-main" d="M-8-17 39 5v4H-8z" />
			<path className="art-lit" d="M-8 3H39v6H-8z" />
			<path className="art-white" d="M-4-10 20 1H-4z" />
			<path className="art-stone" d="M-38-3h24V9h-24z" />
			<path className="art-line-ink" d="M-32 1v4M-26 1v4" />
			<circle className="art-sand" cx="-13" cy="3" r="13" />
			<circle className="art-tile" cx="-13" cy="3" r="8.5" />
			<path className="art-line-white" d="M-13-3.500v2M-13 7.500v2M-19.5 3h2M-8.5 3h2" />
			<path className="art-line-ink" d="M-13 3l3-4" />
		</g>
	),
	'long-noon-emblem-purple': (
		<>
			<path className="art-stone" d="M3 3H57V57H3z" />
			<g className="art-main">
				<path d="M6 6H29V29H6zM31 6H54V29H31zM6 31H29V54H6z" />
			</g>
			<path className="art-ink" d="M31 31H54V54H31z" />
			<g className="art-sand">
				<path d={STAR} transform="translate(17.5 17.5) scale(1.45)" />
				<path d={STAR} transform="translate(42.5 17.5) scale(1.45)" />
				<path d={STAR} transform="translate(17.5 42.5) scale(1.45)" />
			</g>
			<g transform="translate(47 48) rotate(24)">
				<path className="art-lit" d="M-11.5-11.500H11.500V11.500H-11.500z" />
				<path className="art-tile" d={STAR} transform="scale(1.45)" />
			</g>
		</>
	),
	'long-noon-emblem-gold': (
		<>
			<circle className="art-tile" cx="32" cy="32" r="29" />
			<path className="art-line-sand" d="M17 24V44M47 24V44M32 23v11" />
			<path className="art-main" d="M32 5 54 21 50 26H14L10 21z" />
			<path className="art-line-ink" d="M23 16v8M32 11v13M41 16v8" />
			<path className="art-sand" d="M26 33H38l-2 9H28z" />
			<path className="art-main" d="M12 41H52L48 58q-16 5-32 0z" />
			<path className="art-lit" d="M10 39H54V45H10z" />
			<path className="art-line-ink" d="M15 51H49M24 46v5M39 46v5M31 51v7" />
		</>
	),
};
