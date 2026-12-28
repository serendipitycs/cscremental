import type { ScreenDefinition } from '../../ui/screens.ts';
import { CasesScreen } from './CasesScreen.tsx';
import { unseenDrops } from './unseen-drops.ts';

export default {
	place: 'cases',
	title: 'Cases',
	/**
	 * The first cup gives the first case and puts it on sale. Unopened cases don't count, because an
	 * old save can hold some that no longer exist.
	 */
	isOpen: ({ run, permanent }) => run.cupsWon > 0 || permanent.ascensions > 0,
	onEvent: (event) => unseenDrops.record(event),
	onNewGame: () => unseenDrops.clear(),
	Component: CasesScreen,
} satisfies ScreenDefinition;
