import { countOf } from '@cscremental/sim';
import type { ScreenDefinition } from '../../ui/screens.ts';
import { CasesScreen } from './CasesScreen.tsx';
import { unseenDrops } from './unseen-drops.ts';

export default {
	place: 'cases',
	title: 'Cases',
	/** The first cup gives the first case and puts it on sale. */
	isOpen: ({ run, permanent }) =>
		run.cupsWon > 0 ||
		permanent.ascensions > 0 ||
		Object.keys(permanent.unopenedCases).some((id) => countOf(permanent.unopenedCases, id) > 0),
	onEvent: (event) => unseenDrops.record(event),
	Component: CasesScreen,
} satisfies ScreenDefinition;
