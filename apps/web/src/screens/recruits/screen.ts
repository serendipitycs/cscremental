import type { ScreenDefinition } from '../../ui/screens.ts';
import { RecruitsScreen } from './RecruitsScreen.tsx';

export default {
	place: 'team',
	title: 'Recruits',
	order: 1,
	Component: RecruitsScreen,
} satisfies ScreenDefinition;
