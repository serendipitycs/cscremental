import type { Season } from '@cscremental/content';
import { seasonDaysLeft, seasonProgress } from '@cscremental/sim';
import type { Ref } from 'react';
import { Meter } from '../../ui/Meter.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { dateText, daysText, lastDay, nextTier } from './season.ts';
import { caseText, marksText, rewardText } from './tour-text.ts';
import type { TourProps } from './TourScreen.tsx';

interface Props extends TourProps {
	readonly season: Season;
	readonly headingRef: Ref<HTMLHeadingElement>;
}

/** The running season: how long it lasts and what the next Marks bring. */
export function SeasonPanel({ state, content, tours, day, season, headingRef }: Props) {
	const { whole } = useFormat();
	const { marks: total } = seasonProgress(tours, season.id);
	const { tier, marks, marksNeeded } = nextTier(season, total);
	const daysLeft = seasonDaysLeft(season, day);
	const reward = tier
		? rewardText(tier.reward, season.caseId, state, content, whole)
		: caseText(content, season.caseId, 1);

	return (
		<section className="panel tours-lead tours-wide" aria-labelledby="tours-title">
			<div className="tours-lead-text">
				<p className="label">This Tour</p>
				<h2 id="tours-title" ref={headingRef} tabIndex={-1}>
					{season.name}
				</h2>
				<p>{season.description}</p>
				<p>
					<span className="tag">
						{daysLeft === 1
							? 'Last day, ends at midnight'
							: `${daysText(daysLeft)} left, until ${dateText(lastDay(season, day))}`}
					</span>
				</p>
			</div>
			<div className="tours-lead-progress">
				<p className="amount">{marksText(total)}</p>
				<Meter
					label={tier ? `Tier ${tier.number} of ${season.track.length}` : 'Next case'}
					value={marks / marksNeeded}
					text={`${marks} / ${marksNeeded} Marks`}
				/>
				<p>
					{tier
						? `Next reward: ${reward}`
						: `You finished the track. Every ${marksNeeded} Marks bring another ${reward}.`}
				</p>
			</div>
		</section>
	);
}
