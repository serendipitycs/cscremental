import type { Content } from '@cscremental/content';
import { formatWait } from '@cscremental/format';
import {
	isShooting,
	nextCup,
	TICKS_PER_SECOND,
	type GameEvent,
	type GameState,
	type Num,
} from '@cscremental/sim';
import { useEffect, useRef, useState } from 'react';
import { Meter } from '../../ui/Meter.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { cupName, cupRewards } from '../cups/cup-text.ts';

const NEWS_MILLISECONDS = 10_000;

interface Props {
	state: GameState;
	content: Content;
	subscribeToEvents: ScreenProps['subscribeToEvents'];
}

/** Time left while a cup runs, and the win, because the first cups end on this screen. */
export function RangeCup({ state, content, subscribeToEvents }: Props) {
	const { multiplier } = useFormat();
	const news = useCupNews(state, content, subscribeToEvents, multiplier);
	const running = runningCup(state, content);

	if (news === null && running === null) return null;

	return (
		<section className="range-cup" aria-label="Cup">
			{news !== null && (
				<p className="range-cup-news" role="status">
					{news}
				</p>
			)}
			{running !== null && (
				<Meter
					label={running.name}
					value={running.progress}
					text={`${running.left} left`}
					tone="team"
				/>
			)}
			{running?.note !== undefined && <p className="muted">{running.note}</p>}
		</section>
	);
}

function runningCup(state: GameState, content: Content) {
	const cup = state.run.activeCup && nextCup(state, content);
	if (!cup || !state.run.activeCup) return null;
	const elapsed = state.run.activeCup.elapsedTicks;
	const paused = cup.needsPlayer && !isShooting(state);
	return {
		name: cupName(cup, content),
		progress: elapsed / cup.ticks,
		left: formatWait((cup.ticks - elapsed) / TICKS_PER_SECOND),
		note: paused
			? 'Paused. Shoot to keep it going.'
			: cup.needsPlayer
				? 'Shoot to keep it going.'
				: undefined,
	};
}

/** The latest cup win, for a few seconds. */
function useCupNews(
	state: GameState,
	content: Content,
	subscribeToEvents: ScreenProps['subscribeToEvents'],
	multiplier: (value: Num) => string,
): string | null {
	const [news, setNews] = useState<string | null>(null);
	const latest = useRef({ state, content, multiplier });

	useEffect(() => {
		latest.current = { state, content, multiplier };
	});

	useEffect(
		() =>
			subscribeToEvents((event) => {
				const text = cupWonNews(event, latest.current);
				if (text !== null) setNews(text);
			}),
		[subscribeToEvents],
	);

	useEffect(() => {
		if (!news) return;
		const timer = setTimeout(() => setNews(null), NEWS_MILLISECONDS);
		return () => clearTimeout(timer);
	}, [news]);

	return news;
}

export function cupWonNews(
	event: GameEvent,
	{
		state,
		content,
		multiplier,
	}: { state: GameState; content: Content; multiplier: (value: Num) => string },
): string | null {
	if (event.type !== 'cupWon') return null;
	const rewards = cupRewards(state, content, event.cupId, multiplier, event.circuit);
	return [`${cupName(event, content)} won`, ...rewards].join(' · ');
}
