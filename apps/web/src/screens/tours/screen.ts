import type { ScreenDefinition } from '../../ui/screens.ts';
import { tourNews } from './tour-news.ts';
import { TourScreen } from './TourScreen.tsx';

export default {
	place: 'tour',
	title: 'Tour',
	/** Tours open at the first ascension, and never before the game has a season. */
	isOpen: ({ permanent }) => permanent.tours !== null,
	onEvent: (event) => tourNews.record(event),
	onNewGame: () => tourNews.clear(),
	Component: TourScreen,
} satisfies ScreenDefinition;
