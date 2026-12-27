import type { ReactNode } from 'react';

/** A clover leaf that points up from the origin. */
const LEAF = 'M0 0-10-9a6.5 6.5 0 0 1 10-9 6.5 6.5 0 0 1 10 9z';

export const EMBLEMS: Record<string, ReactNode> = {
	'launch-emblem-blue': (
		<>
			<path className="art-main" d="M14 5H50L59 14V50L50 59H14L5 50V14z" />
			<path className="art-stitch" d="M16 10H48L54 16V48L48 54H16L10 48V16z" />
			<path className="art-white" d="M20 20q0-5 5-5H39q5 0 5 5V36H20z" />
			<path className="art-white" d="M14 31a4 4 0 0 1 8 0v5H42V31a4 4 0 0 1 8 0V45H14z" />
			<path className="art-deep" d="M22 34H42V40H22z" />
			<path className="art-ink" d="M17 45h5v5h-5zM42 45h5v5h-5z" />
		</>
	),
	'launch-emblem-purple': (
		<>
			<path className="art-line-main" d="M32 34q1 16 11 25" />
			<g className="art-main">
				<path d={LEAF} transform="translate(30 31) rotate(-90) scale(1.25)" />
				<path d={LEAF} transform="translate(32 29) scale(1.25)" />
				<path d={LEAF} transform="translate(32 33) rotate(180) scale(1.25)" />
			</g>
			<path className="art-lit" d={LEAF} transform="translate(59 31) rotate(-90) scale(1.25)" />
			<path className="art-line-deep" d="M32 24v-9M25 31h-9M32 38v9" />
			<path className="art-line-ink" d="M41 31h11M47 26l5 5-5 5" />
		</>
	),
	'launch-emblem-pink': (
		<>
			<circle className="art-deep" cx="32" cy="32" r="28" />
			<path className="art-silver" d="M10 30 14 18h5l-1 17 4 14h-9zM54 30 50 18h-5l1 17-4 14h9z" />
			<path className="art-white" d="M20 60V47q0-7 7-7H37q7 0 7 7V60z" />
			<path className="art-white" d="M21 43 17 20h6l5 20zM43 43l4-23h-6l-5 20z" />
			<circle className="art-white" cx="32" cy="33" r="7" />
			<path className="art-main" d="M7 11H57V22H7z" />
			<path className="art-lit" d="M16 11h7v11h-7zM29 11h7v11h-7zM42 11h7v11h-7z" />
			<path className="art-main" d="M7 20h7v11H7zM50 20h7v11h-7z" />
		</>
	),
	'launch-emblem-red': (
		<>
			<path className="art-steel" d="M14 48h6V60h-6zM44 48h6V60h-6z" />
			<path className="art-main" d="M8 14H56L60 18V48L56 52H8L4 48V18z" />
			<path className="art-ink" d="M9 21H38V46H9zM41 21H55V46H41z" />
			<path className="art-digit" d="M15 25V42M22 25H32V33.5H22V42H32" />
			<path className="art-digit-dim" d="M44.5 25H51.5V42" />
			<path className="art-main" d="M24 14V8H40v6z" />
			<circle className="art-lit" cx="32" cy="9" r="4.5" />
		</>
	),
	'launch-emblem-gold': (
		<>
			<path className="art-deep" d="M12 3H28L36 24 24 28z" />
			<path className="art-white" d="M52 3H36L28 24 40 28z" />
			<circle className="art-main" cx="32" cy="41" r="20" />
			<circle className="art-lit" cx="32" cy="41" r="15.5" />
			<path
				className="art-digit-ink"
				d="M20.5 35.5V46.5M24.8 35.5H30V46.5H24.8M26.5 41H30M38.5 35.5H43.5V46.5H38.5z"
			/>
			<path className="art-line-ink" d="M34.2 38.8v.1M34.2 43.2v.1" />
		</>
	),
};
