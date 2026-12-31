import type { ReactNode } from 'react';

/** Original line icons on a 24 by 24 grid, one per aim upgrade. */
const ICONS: Readonly<Record<string, ReactNode>> = {
	'hit-pay': (
		<>
			<circle cx="12" cy="12" r="8" />
			<path d="M12 8v8M9.5 10.2c.6-1 1.5-1.5 2.5-1.5 1.4 0 2.5.8 2.5 2s-1.1 2-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2c1 0 1.9-.5 2.5-1.5" />
		</>
	),
	'extra-targets': (
		<>
			<circle cx="7" cy="14" r="4" />
			<circle cx="17" cy="14" r="4" />
			<circle cx="12" cy="7" r="3.5" />
		</>
	),
	'auto-reload': (
		<>
			<path d="M19.5 8.5A8.5 8.5 0 1 0 20.5 13" />
			<path d="M20.5 3.5v5h-5" />
		</>
	),
	'forgiving-hitbox': (
		<>
			<circle cx="12" cy="12" r="8.5" />
			<circle cx="12" cy="9" r="3.2" />
			<path d="M8 16.5c1.2 1.2 2.5 1.8 4 1.8s2.8-.6 4-1.8" />
		</>
	),
	'hold-to-fire': (
		<>
			<path d="M8 4.5h8v10.5a4 4 0 0 1-8 0z" />
			<path d="M12 4.5V10" />
			<path d="M6 20.5h12" />
		</>
	),
	'bonus-bots': (
		<>
			<circle cx="8.5" cy="13" r="4.2" />
			<circle cx="15.5" cy="11" r="4.2" />
			<path d="M15.5 8.2v5.6M12.7 11h5.6" />
		</>
	),
};

const FALLBACK = (
	<>
		<circle cx="12" cy="12" r="8" />
		<path d="M12 8v8M8 12h8" />
	</>
);

export function UpgradeIcon({ id }: { id: string }) {
	return (
		<svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
			{ICONS[id] ?? FALLBACK}
		</svg>
	);
}
