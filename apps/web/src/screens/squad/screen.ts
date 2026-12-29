import { isUnlockOpen } from '@cscremental/sim';
import type { ScreenDefinition } from '../../ui/screens.ts';
import { SquadScreen } from './SquadScreen.tsx';

export default {
	place: 'team',
	title: 'Squad',
	order: 3,
	isOpen: (state) => isUnlockOpen(state, 'secondSquad'),
	Component: SquadScreen,
} satisfies ScreenDefinition;
