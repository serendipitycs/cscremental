import type { Modifier, TreeNode, TreeUnlock } from '@cscremental/content';
import type { ReactNode } from 'react';
import type { BranchId } from './layout.ts';

type NodeIconName = Modifier['stat'] | TreeUnlock | 'slot';
export type TreeIconName = NodeIconName | BranchId | 'renown' | 'lock' | 'check';

/** Original line icons on a 24 by 24 grid, in the style of `ui/Icon.tsx`. */
const ICONS: Record<TreeIconName, ReactNode> = {
	range: (
		<>
			<circle cx="12" cy="12" r="7.5" />
			<path d="M12 2v5.5M12 16.5V22M2 12h5.5M16.5 12H22" />
		</>
	),
	team: (
		<>
			<circle cx="8.5" cy="8" r="3" />
			<path d="M3 20v-2.5a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4V20M15 5.3a3 3 0 0 1 0 5.4M17.5 14a4 4 0 0 1 3.5 4v2" />
		</>
	),
	business: <path d="M3 8h18v11.5H3zM9 8V4.5h6V8M3 13h18M12 11.5v3" />,
	vault: (
		<>
			<path d="M3.5 3.5h17v15h-17zM6.5 18.5V21M17.5 18.5V21" />
			<circle cx="12" cy="11" r="3.8" />
			<path d="M12 7.2v2M12 12.8v2M8.2 11h2M13.8 11h2" />
		</>
	),

	hitPay: (
		<>
			<circle cx="10" cy="14" r="7" />
			<path d="M10 14 20 4M16.5 3.5V7.5H20.5" />
		</>
	),
	fireRate: <path d="M5 20V9l2-4 2 4v11zM15 20V9l2-4 2 4v11zM5 16h4M15 16h4" />,
	focusGain: (
		<>
			<path d="M2 12c5.5-8 14.5-8 20 0-5.5 8-14.5 8-20 0z" />
			<circle cx="12" cy="12" r="2.8" />
		</>
	),
	rangeCases: <path d="M3 11h13v9H3zM3 14.5h13M9.5 13v3M19 3v7M15.5 6.5h7" />,
	income: (
		<>
			<ellipse cx="12" cy="6" rx="7" ry="3" />
			<path d="M5 6v6c0 4 14 4 14 0V6M5 12v6c0 4 14 4 14 0v-6" />
		</>
	),
	startingIncome: <path d="M5 21.5V3M5 4h13l-3 4 3 4H5M10 21.5h9M14.5 17v4.5" />,
	caliberGain: <path d="m5 12 7-7 7 7M5 19l7-7 7 7" />,
	cupFee: <path d="M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3zM14.5 7v10" />,
	cupTime: (
		<>
			<circle cx="12" cy="13.5" r="7.5" />
			<path d="M12 9v4.5l3 2M9.5 2.5h5M12 2.5V6" />
		</>
	),
	caseLuck: <path d="m12 2.5 2.6 6.9L21.5 12l-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6z" />,
	awayIncome: <path d="M19.5 15A8.5 8.5 0 0 1 9 4.5 8.5 8.5 0 1 0 19.5 15zM16 4v5M13.5 6.5h5" />,
	awayHours: <path d="M6 3h12M6 21h12M7.5 3v4L12 12l4.5-5V3M7.5 21v-4L12 12l4.5 5v4" />,
	extraTargets: (
		<>
			<circle cx="7" cy="14" r="4" />
			<circle cx="17" cy="14" r="4" />
			<circle cx="12" cy="7" r="3.5" />
		</>
	),
	headHitbox: (
		<>
			<circle cx="12" cy="12" r="8.5" />
			<circle cx="12" cy="9" r="3.2" />
		</>
	),
	bonusBots: (
		<>
			<circle cx="8" cy="12" r="4" />
			<circle cx="16" cy="12" r="4" />
		</>
	),

	plateTargets: (
		<>
			<circle cx="12" cy="12" r="9" />
			<circle cx="12" cy="12" r="5.5" />
			<path d="M12 12h.01" strokeWidth="2.5" />
		</>
	),
	pairTargets: (
		<>
			<circle cx="7.5" cy="14.5" r="5" />
			<circle cx="17" cy="8" r="4.5" />
		</>
	),
	runnerTargets: (
		<>
			<circle cx="15.5" cy="12" r="6" />
			<path d="M2 8h5M2 12h4M2 16h5" />
		</>
	),
	automaticAscending: (
		<path d="M19.5 8.5A8.5 8.5 0 1 0 20.5 13M20.5 3.5v5h-5M12 16.5v-7M9 12l3-3 3 3" />
	),
	bulkOpening: <path d="M3 13h8.5v7H3zM12.5 13H21v7h-8.5zM7.8 4h8.5v7H7.8z" />,
	slot: <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 8.5v7M8.5 12h7" />,

	renown: <path d="M7 4h10l4 5.5L12 20.5 3 9.5zM3 9.5h18M12 20.5 8.5 9.5 12 4l3.5 5.5z" />,
	lock: <path d="M5 11h14v9.5H5zM8 11V7.5a4 4 0 0 1 8 0V11" />,
	check: <path d="m5 12.5 4.5 4.5L19 7" />,
};

export function TreeIcon({ name }: { name: TreeIconName }) {
	return (
		<svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
			{ICONS[name]}
		</svg>
	);
}

/** The picture follows from what the node does, so new nodes need no art. */
export function nodeIcon({ unlocks, opensSlot, modifiers, branch }: TreeNode): TreeIconName {
	return unlocks[0] ?? (opensSlot ? 'slot' : (modifiers[0]?.stat ?? branch));
}
