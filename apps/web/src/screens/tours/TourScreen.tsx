import type { Content } from '@cscremental/content';
import { currentSeason, type GameState, type TourState } from '@cscremental/sim';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { expectedIncome } from '../../game/recent-shooting.ts';
import type { ScreenProps } from '../../ui/screens.ts';
import { DailyContracts } from './DailyContracts.tsx';
import { ItemChoicePanel } from './ItemChoicePanel.tsx';
import { LastSeasonPanel } from './LastSeasonPanel.tsx';
import { LooksPanel } from './LooksPanel.tsx';
import { NewsPanel } from './NewsPanel.tsx';
import { OffSeasonPanel } from './OffSeasonPanel.tsx';
import { lastSeason } from './season.ts';
import { SeasonPanel } from './SeasonPanel.tsx';
import { TourCupPanel } from './TourCupPanel.tsx';
import './tours.css';
import { TrackPanel } from './TrackPanel.tsx';
import { WeeklyContract } from './WeeklyContract.tsx';

export interface TourProps {
	readonly state: GameState;
	readonly content: Content;
	readonly tours: TourState;
	/** The latest day seen, which decides what is open. */
	readonly day: string;
}

export function TourScreen({ snapshot, content, dispatch }: ScreenProps) {
	const { state } = snapshot;
	const { tours, latestDay: day } = state.permanent;
	const heading = useRef<HTMLHeadingElement>(null);
	if (!tours || day === null) return null;

	const props: TourProps = { state, content, tours, day };
	const season = currentSeason(state, content);
	const previous = season ? null : lastSeason(tours, content, day);
	/** For panels that disappear with the button that was pressed in them. */
	const leaveTo = (change: () => void) => {
		flushSync(change);
		heading.current?.focus();
	};

	return (
		<div className="tours-screen">
			<NewsPanel content={content} leaveTo={leaveTo} />
			<ItemChoicePanel {...props} dispatch={dispatch} leaveTo={leaveTo} />
			{season ? (
				<SeasonPanel {...props} season={season} headingRef={heading} />
			) : (
				<OffSeasonPanel {...props} headingRef={heading} />
			)}
			<DailyContracts {...props} dispatch={dispatch} />
			<div className="tours-side">
				<WeeklyContract {...props} season={season} />
				<TourCupPanel
					{...props}
					season={season}
					perSecond={expectedIncome(snapshot, content)}
					dispatch={dispatch}
				/>
			</div>
			{season && <TrackPanel {...props} season={season} />}
			{previous && <LastSeasonPanel {...props} season={previous} />}
			<LooksPanel state={state} content={content} dispatch={dispatch} />
		</div>
	);
}
