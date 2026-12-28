import type { ScreenDefinition } from '../../ui/screens.ts';
import { CupsScreen } from './CupsScreen.tsx';

export default {
	place: 'team',
	title: 'Training & cups',
	order: 2,
	Component: CupsScreen,
} satisfies ScreenDefinition;
