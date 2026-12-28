import type { ScreenDefinition } from '../../ui/screens.ts';
import { LoadoutScreen } from './LoadoutScreen.tsx';

export default {
	place: 'loadout',
	title: 'Loadout',
	/** The first case opens it. A later run never closes it again, because items are kept. */
	isOpen: ({ permanent }) => permanent.inventory.length > 0,
	Component: LoadoutScreen,
} satisfies ScreenDefinition;
