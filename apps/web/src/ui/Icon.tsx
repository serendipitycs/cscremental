import type { ReactNode } from 'react';

/** Original line icons on a 24 by 24 grid. They take the color and size of the text around them. */
const ICONS = {
	range: (
		<>
			<circle cx="12" cy="12" r="7.5" />
			<path d="M12 2v5.5M12 16.5V22M2 12h5.5M16.5 12H22" />
			<path d="M12 12h.01" strokeWidth="2.5" />
		</>
	),
	team: (
		<>
			<circle cx="12" cy="7" r="3" />
			<path d="M6.5 20v-2.5a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4V20" />
			<path d="M5.5 5.5a2.5 2.5 0 0 0 0 4.6M2 17.5v-1a3 3 0 0 1 2-2.8M18.5 5.5a2.5 2.5 0 0 1 0 4.6M22 17.5v-1a3 3 0 0 0-2-2.8" />
		</>
	),
	cases: (
		<>
			<path d="M3 9.5 5.5 5h13L21 9.5V19H3z" />
			<path d="M3 9.5h6.5M14.5 9.5H21M9.5 8h5v4.5h-5zM7 19v-4M17 19v-4" />
		</>
	),
	loadout: (
		<>
			<path d="M3 4h11v7H3zM17 4h4v7h-4zM3 14h4v6H3zM10 14h11v6H10z" />
			<path d="M6 7.5h5M13 17h5" />
		</>
	),
	tree: (
		<>
			<path d="M12 15.5V12M12 12 6 8.5M12 12l6-3.5M12 12V7.5" />
			<path d="m12 2.5 2.5 2.5L12 7.5 9.5 5zM5 4l2.3 2.3L5 8.6 2.7 6.3zM19 4l2.3 2.3L19 8.6l-2.3-2.3zM12 15.5l3 3-3 3-3-3z" />
		</>
	),
	tour: (
		<>
			<path d="M5 21.5V3M5 4.5c4.5-2.5 8 2.5 14 0v9c-6 2.5-9.5-2.5-14 0" />
			<path d="m9.5 9 2 2 3.5-3.5" />
		</>
	),
	bench: (
		<>
			<path d="M9 3h6M10 3v6.5L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9.5V3" />
			<path d="M7.5 15h9" />
		</>
	),
	settings: (
		<>
			<path d="M3 7h9M18 7h3M3 17h3M12 17h9" />
			<circle cx="15" cy="7" r="2.8" />
			<circle cx="9" cy="17" r="2.8" />
		</>
	),
	about: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 11v5.5M12 7.5h.01" />
		</>
	),
	style: (
		<>
			<path d="M4 4h7v7H4zM13 13h7v7h-7z" />
			<circle cx="16.5" cy="7.5" r="3.5" />
			<path d="m7.5 13 3.5 7H4z" />
		</>
	),
	back: <path d="m14.5 5-7 7 7 7" />,
	item: <path d="m12 3 7.5 4.5v9L12 21l-7.5-4.5v-9zM12 12l7.5-4.5M12 12v9M12 12 4.5 7.5" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
	return (
		<svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
			{ICONS[name]}
		</svg>
	);
}

export function Logo() {
	return (
		<svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
			<path className="logo-frame" d="M2 9V2h7M23 2h7v7M30 23v7h-7M9 30H2v-7" />
			<path className="logo-bars" d="M7 24v-6l4-2v8zM14 24V13.5l4-2V24zM21 24V9l4-2v17z" />
		</svg>
	);
}
