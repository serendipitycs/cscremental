import type { ReactNode } from 'react';

const GLYPHS = {
	pin: <path d="M8 3h8l-1.5 7 3.5 4H6l3.5-4zM12 14v7" />,
	favourite: <path d="M12 20 4 12a4.8 4.8 0 0 1 8-5.2A4.8 4.8 0 0 1 20 12z" />,
	locked: <path d="M5 11h14v9H5zM8 11V7.5a4 4 0 0 1 8 0V11" />,
	unlocked: <path d="M5 11h14v9H5zM8 11V7.5a4 4 0 0 1 7.6-1.7" />,
	close: <path d="m6 6 12 12M18 6 6 18" />,
	empty: <path d="M12 6v12M6 12h12" />,
} satisfies Record<string, ReactNode>;

/** Small signs that only this screen uses, drawn like the shared icons. */
export function Glyph({ name }: { name: keyof typeof GLYPHS }) {
	return (
		<svg className={`icon loadout-glyph loadout-glyph-${name}`} viewBox="0 0 24 24" aria-hidden>
			{GLYPHS[name]}
		</svg>
	);
}
