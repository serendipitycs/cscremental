import type { Season } from '@cscremental/content';
import { formatReadyIn, formatWait } from '@cscremental/format';
import {
	nextTourCup,
	runningTourCup,
	TICKS_PER_SECOND,
	tourCupBlocker,
	type NextTourCup,
	type Num,
	type RunningTourCup,
} from '@cscremental/sim';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { RivalCrest } from '../../art/tours/RivalCrest.tsx';
import { Meter } from '../../ui/Meter.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { savedShare } from '../cups/training.ts';
import { tourCupName } from './tour-text.ts';
import type { TourProps } from './TourScreen.tsx';

interface Props extends TourProps, Pick<ScreenProps, 'dispatch'> {
	readonly season: Season | null;
	/** The income to expect, for the time until the fee is affordable. */
	readonly perSecond: Num;
}

/** The Tour cup: entering it during a season, and the time left while it runs, even after the season. */
export function TourCupPanel({ state, content, season, perSecond, dispatch }: Props) {
	const { amount } = useFormat();
	const heading = useRef<HTMLHeadingElement>(null);
	const running = runningTourCup(state, content);
	const next = nextTourCup(state, content);
	const seasonId = running?.seasonId ?? season?.id;
	if (seasonId === undefined) return null;

	const { tourCupsWon, money } = state.run;
	const cup = content.seasons.get(seasonId)?.cup;
	return (
		<section className="panel" aria-labelledby="tours-cup-title">
			<header className="tours-heading">
				<div>
					{/* Contracts call it this, whatever the season calls it. */}
					{cup && <p className="label">Tour cup</p>}
					<h2 id="tours-cup-title" ref={heading} tabIndex={-1}>
						{tourCupName(content, seasonId)}
					</h2>
				</div>
				{tourCupsWon > 0 && <p className="muted number">{tourCupsWon} won in this run</p>}
			</header>
			{cup && (
				<div className="tours-rival">
					<RivalCrest seasonId={seasonId} />
					<div>
						<p>
							<span className="label">Rival</span> <strong>{cup.rival.name}</strong>
						</p>
						<p className="muted">{cup.rival.description}</p>
					</div>
				</div>
			)}
			{running ? showRunning(running) : next ? showNext(next) : <SignTeam />}
		</section>
	);

	function showRunning({ seasonId, elapsedTicks, ticks }: RunningTourCup) {
		const name = content.seasons.get(seasonId)?.name ?? 'last';
		return (
			<>
				<p className="muted">
					{seasonId === season?.id
						? 'Your team is playing. This cup can’t be lost, so just let it run.'
						: `The ${name} Tour is over, but this cup still counts for it.`}
				</p>
				<Meter
					label="Playing"
					value={elapsedTicks / ticks}
					text={`${formatWait((ticks - elapsedTicks) / TICKS_PER_SECOND)} left`}
					tone="team"
				/>
			</>
		);
	}

	function showNext({ fee, ticks }: NextTourCup) {
		return (
			<>
				<p className="muted">
					Takes {formatWait(ticks / TICKS_PER_SECOND)}, runs beside your normal cups and can’t be
					lost. It counts for contracts, but doesn’t raise your income.
				</p>
				<Meter
					label={`${amount(money)} of ${amount(fee)}`}
					value={savedShare(money, fee)}
					text={formatReadyIn({ price: fee, money, perSecond }) ?? 'earn it by aiming'}
				/>
				<button
					type="button"
					className="primary"
					disabled={tourCupBlocker(state, content) !== null}
					onClick={() => {
						// The button is gone once the cup runs, so the focus moves to the heading.
						flushSync(() => dispatch({ type: 'enterTourCup' }));
						heading.current?.focus();
					}}
				>
					Enter for {amount(fee)}
				</button>
			</>
		);
	}
}

function SignTeam() {
	return (
		<p className="muted">
			It needs a full team. <a href="#team/recruits">Sign all five recruits</a> to enter.
		</p>
	);
}
