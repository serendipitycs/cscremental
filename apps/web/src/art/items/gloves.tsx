import type { ReactNode } from 'react';

/** An open hand from the wrist up, 36 wide and 40 high. The thumb is on the left. */
export const FINGERS =
	'M18 30V13a4 4 0 0 1 8 0V30zM26 30V9a4 4 0 0 1 8 0V30zM34 30V11a4 4 0 0 1 8 0V30zM42 30V17a4 4 0 0 1 8 0V30z';
export const PALM = 'M18 27H50V41L45 48H24L18 42 8 32a4.2 4.2 0 0 1 6-6l4 4z';

export const GLOVES: Record<string, ReactNode> = {
	'launch-gloves-blue': (
		<>
			<path className="art-main" d={FINGERS} />
			<path className="art-main" d={PALM} />
			<path className="art-deep" d="M22 45H48V60H22z" />
			<path className="art-white" d="M27 48H43V57H27z" />
			<path className="art-line-ink" d="M30 51h10M30 54h6" />
			<path className="art-stitch" d="M23 32H46V40L43 43H27L23 39z" />
		</>
	),
	'launch-gloves-purple': (
		<>
			<g transform="rotate(180 32 30)">
				<path className="art-silver" d={FINGERS} />
				<path className="art-silver" d={PALM} />
				<path className="art-steel" d="M22 45H48V57H22z" />
			</g>
			<path
				className="art-main"
				d="M14 33q4 4 8 0t8 1 8-1 8 1V50a4 4 0 0 1-3 3.5V59a2 2 0 0 1-4 0V55l-1-3v3a2.5 2.5 0 0 1-5 0h-1v4a2 2 0 0 1-4 0V54l-2-3v2a2 2 0 0 1-5 0l-1-3v6a2 2 0 0 1-4 0V49a4 4 0 0 1-2-3z"
			/>
			<path className="art-line-lit" d="M18 39v5M26 40v6M34 40v5" />
			<path className="art-main" d="M53 50q5 7 0 9-5-2 0-9z" />
		</>
	),
	'launch-gloves-pink': (
		<>
			<g transform="translate(5.5 0) scale(0.84)">
				<path className="art-main" d={FINGERS} />
				<path className="art-main" d={PALM} />
				<path className="art-line-lit" d="M22 14v9M30 10v12M38 12v11M46 18v6" />
				<path
					className="art-white"
					d="M20 43a5 5 0 0 1 8-2 6 6 0 0 1 9 0 6 6 0 0 1 9 1 5 5 0 0 1 3 9 5 5 0 0 1-8 3 6 6 0 0 1-9 0 6 6 0 0 1-9-1 5 5 0 0 1-3-10z"
				/>
			</g>
			<path className="art-silver" d="M5 33h5V57h3v4H2V57h3zM54 33h5V57h3v4H51V57h3z" />
			<path className="art-rope-edge" d="M8 39q24 30 48 0" />
			<path className="art-rope" d="M8 39q24 30 48 0" />
			<circle className="art-lit" cx="7.5" cy="32" r="4" />
			<circle className="art-lit" cx="56.5" cy="32" r="4" />
		</>
	),
	'launch-gloves-red': (
		<>
			<g transform="translate(29.5 6) rotate(-9) scale(.66 .92)">
				<g transform="translate(-50 0)">
					<path className="art-dark" d="M21 40H49V59H21z" />
					<path className="art-main" d={FINGERS} />
					<path className="art-main" d={PALM} />
					<path className="art-line-lit" d="M22 15v9M30 11v10M38 13v9" />
				</g>
			</g>
			<g transform="translate(34.5 6) rotate(9) scale(-.66 .92)">
				<g transform="translate(-50 0)">
					<path className="art-dark" d="M21 40H49V59H21z" />
					<path className="art-main" d={FINGERS} />
					<path className="art-main" d={PALM} />
					<path className="art-line-lit" d="M22 15v9M30 11v10M38 13v9" />
				</g>
			</g>
		</>
	),
	'launch-gloves-gold': (
		<g transform="rotate(-12 32 32)">
			<path className="art-deep" d="M3 27H17V51H3z" />
			<path className="art-main" d="M20 29 27 11a4.5 4.5 0 0 1 8.5 3L32 28z" />
			<path className="art-main" d="M14 26H36L41 30V46L35 52H14z" />
			<path className="art-main" d="M30 25H52V34H30z" />
			<path className="art-white" d="M50 25h6a4.5 4.5 0 0 1 0 9h-6z" />
			<path className="art-lit" d="M28 34H42a4 4 0 0 1 0 8H28zM27 42H40a4 4 0 0 1 0 8H27z" />
			<path className="art-line-ink" d="M18 32l5 5-4 5 4 5" />
			<path
				className="art-lit"
				d="m50 6 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM55 43l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"
			/>
		</g>
	),
};
