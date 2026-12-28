import type { ScreenDefinition } from '../../ui/screens.ts';
import { TreeScreen } from './TreeScreen.tsx';

export default {
	place: 'tree',
	title: 'Ascension tree',
	isOpen: ({ permanent }) => permanent.ascensions > 0,
	Component: TreeScreen,
} satisfies ScreenDefinition;
