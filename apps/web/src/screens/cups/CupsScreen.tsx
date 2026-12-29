import { num } from '@cscremental/sim';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { expectedIncome } from '../../game/recent-shooting.ts';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { AscendDialog } from './AscendDialog.tsx';
import { AscendPanel } from './AscendPanel.tsx';
import { isConfirmingAscension, isTimeToAscend } from './ascension.ts';
import { CoachPanel } from './CoachPanel.tsx';
import { cupWonNews } from './cup-text.ts';
import { CupsPanel } from './CupsPanel.tsx';
import { GoalPanel } from './GoalPanel.tsx';
import { IncomePanel } from './IncomePanel.tsx';
import { SourcesPanel } from './SourcesPanel.tsx';
import { TrainingPanel } from './TrainingPanel.tsx';
import './cups.css';

const NEWS_MILLISECONDS = 10_000;

export function CupsScreen(props: ScreenProps) {
	const { snapshot, content, dispatch } = props;
	const { state } = snapshot;
	const perSecond = expectedIncome(snapshot, content);
	const [askedAfter, setAskedAfter] = useState<number | null>(null);
	const goal = useRef<HTMLHeadingElement>(null);
	const news = useNews(props);
	const askToAscend = () => setAskedAfter(state.permanent.ascensions);

	return (
		<div className="cups-screen">
			<p className="cups-notice cups-news" role="status">
				{news}
			</p>
			<nav className="cups-jumps" aria-label="On this page">
				<Jump to="cups-goal-title">Goal</Jump>
				<Jump to="cups-list-title">Cups</Jump>
				<Jump to="cups-training-title">Training</Jump>
				<Jump to="cups-ascend-title" isNew={isTimeToAscend(state, content)}>
					{isTimeToAscend(state, content) ? 'Renown full' : 'Ascend'}
				</Jump>
			</nav>
			<GoalPanel
				state={state}
				content={content}
				perSecond={perSecond}
				headingRef={goal}
				onEnterCup={() => dispatch({ type: 'enterCup' })}
				onAscend={askToAscend}
			/>
			<div className="cups-list">
				<CupsPanel state={state} content={content} />
			</div>
			<div className="cups-main">
				<IncomePanel state={state} content={content} />
				<TrainingPanel {...{ state, content, perSecond, dispatch }} />
				<SourcesPanel {...{ state, content, perSecond, dispatch }} />
			</div>
			<div className="cups-side">
				<AscendPanel state={state} content={content} onAscend={askToAscend} />
				<CoachPanel state={state} content={content} dispatch={dispatch} />
			</div>
			{isConfirmingAscension(askedAfter, state, content) && (
				<AscendDialog
					state={state}
					content={content}
					onConfirm={() => {
						if (!dispatch({ type: 'ascend' }).ok) return false;
						// Nothing outside the dialog can have the focus until it is gone.
						flushSync(() => setAskedAfter(null));
						goal.current?.focus();
						return true;
					}}
					onCancel={() => setAskedAfter(null)}
				/>
			)}
		</div>
	);
}

/** Goes to a heading further down. Not a link, because the hash of the address names the screen. */
function Jump(props: { to: string; isNew?: boolean; children: ReactNode }) {
	const { to, isNew = false, children } = props;
	const jump = () => {
		const heading = document.getElementById(to);
		if (!heading) return;
		heading.tabIndex = -1;
		heading.focus({ preventScroll: true });
		heading.scrollIntoView();
	};
	return (
		<button type="button" className={isNew ? 'cups-jump-new' : undefined} onClick={jump}>
			{children}
		</button>
	);
}

/** The latest cup or ascension, for a few seconds. */
function useNews({ snapshot, content, subscribeToEvents }: ScreenProps): string | null {
	const { whole, multiplier } = useFormat();
	const [news, setNews] = useState<{ readonly text: string } | null>(null);
	const latest = useRef({ state: snapshot.state, whole, multiplier });

	useEffect(() => {
		latest.current = { state: snapshot.state, whole, multiplier };
	});

	useEffect(
		() =>
			subscribeToEvents((event) => {
				const { state, whole, multiplier } = latest.current;
				const won = cupWonNews(event, { state, content, multiplier });
				if (won !== null) {
					setNews({ text: won });
				} else if (event.type === 'ascended') {
					setNews({ text: `+${whole(num(event.renown))} Renown · A new run begins` });
				}
			}),
		[subscribeToEvents, content],
	);

	useEffect(() => {
		if (!news) return;
		const timer = setTimeout(() => setNews(null), NEWS_MILLISECONDS);
		return () => clearTimeout(timer);
	}, [news]);

	return news?.text ?? null;
}
