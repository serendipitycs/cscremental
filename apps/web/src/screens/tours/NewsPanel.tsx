import type { Content } from '@cscremental/content';
import { useSyncExternalStore } from 'react';
import { tourNews } from './tour-news.ts';
import { newsText } from './tour-text.ts';

interface Props {
	content: Content;
	leaveTo: (change: () => void) => void;
}

/** What contracts and Marks brought, until the player has read it. */
export function NewsPanel({ content, leaveTo }: Props) {
	const news = useSyncExternalStore(tourNews.subscribe, tourNews.get, tourNews.get);
	return (
		<div className="tours-news tours-wide">
			{/* Always in the page, because screen readers only announce changes to an element they know. */}
			<div role="status">
				{news.length > 0 && (
					<ul>
						{news.map((entry, index) => (
							<li key={index}>{newsText(entry, content)}</li>
						))}
					</ul>
				)}
			</div>
			{news.length > 0 && (
				<button type="button" onClick={() => leaveTo(tourNews.clear)}>
					Got it
				</button>
			)}
		</div>
	);
}
