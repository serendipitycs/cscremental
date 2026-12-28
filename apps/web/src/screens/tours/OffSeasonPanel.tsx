import { nextSeason, TOURS } from '@cscremental/sim';
import type { Ref } from 'react';
import { Meter } from '../../ui/Meter.tsx';
import { dateText, daysText, daysUntilStart } from './season.ts';
import type { TourProps } from './TourScreen.tsx';

interface Props extends TourProps {
	readonly headingRef: Ref<HTMLHeadingElement>;
}

/** Between seasons. It names a date only when the next season already has one. */
export function OffSeasonPanel({ content, tours, day, headingRef }: Props) {
	const next = nextSeason(content, day);
	const { marks } = tours.offSeason;
	return (
		<section className="panel tours-lead tours-wide" aria-labelledby="tours-title">
			<div className="tours-lead-text">
				<p className="label">Between Tours</p>
				<h2 id="tours-title" ref={headingRef} tabIndex={-1}>
					Off-season
				</h2>
				{next ? (
					<>
						<p>
							The next Tour is {next.name}. Contracts continue until then, and their Marks bring
							normal cases.
						</p>
						<p>
							<span className="tag">
								Starts on {dateText(next.startsOn)}, in {daysText(daysUntilStart(next, day))}
							</span>
						</p>
					</>
				) : (
					<p>
						The next Tour is being prepared. Contracts continue until then, and their Marks bring
						normal cases.
					</p>
				)}
			</div>
			<div className="tours-lead-progress">
				<Meter
					label="Next case"
					value={marks / TOURS.marksPerCase}
					text={`${marks} / ${TOURS.marksPerCase} Marks`}
				/>
				<p className="muted">These Marks don’t count for the next Tour.</p>
			</div>
		</section>
	);
}
