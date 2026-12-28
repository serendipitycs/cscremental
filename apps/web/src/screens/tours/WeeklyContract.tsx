import type { Season } from '@cscremental/content';
import { openedWeeklies, openWeekly, seasonProgress } from '@cscremental/sim';
import { ContractRow } from './ContractRow.tsx';
import { daysText, daysUntilNextWeekly } from './season.ts';
import type { TourProps } from './TourScreen.tsx';

interface Props extends TourProps {
	/** Null between seasons. */
	readonly season: Season | null;
}

export function WeeklyContract({ content, tours, day, season }: Props) {
	const weekly = openWeekly(tours, content, day);
	const contract = weekly && content.contracts.get(weekly.contractId);
	const finished = season ? seasonProgress(tours, season.id).finishedWeeklies : [];
	const later = season
		? openedWeeklies(season, day).filter(
				(id) => id !== weekly?.contractId && !finished.includes(id),
			).length
		: 0;

	return (
		<section className="panel" aria-labelledby="tours-weekly-title">
			<header className="tours-heading">
				<h2 id="tours-weekly-title">Weekly contract</h2>
				{season && (
					<p className="muted number">
						{finished.length} of {season.weeklies.length} finished
					</p>
				)}
			</header>
			{contract && <ContractRow contract={contract} progress={weekly.progress} />}
			{!contract && <p>{doneText()}</p>}
			{later > 0 && (
				<p className="muted">
					{later === 1 ? '1 more is' : `${later} more are`} open and can be done after this one.
				</p>
			)}
		</section>
	);

	function doneText(): string {
		if (!season) return 'You finished this one. The next one comes on Monday.';
		const days = daysUntilNextWeekly(season, day);
		return days === null
			? 'You finished every weekly contract of this Tour.'
			: `You finished this one. The next one opens in ${daysText(days)}.`;
	}
}
