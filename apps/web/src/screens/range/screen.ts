import type { ScreenDefinition } from '../../ui/screens.ts';
import { RangeScreen } from './RangeScreen.tsx';

export default {
	place: 'range',
	title: 'Aim range',
	fill: true,
	Component: RangeScreen,
} satisfies ScreenDefinition;
