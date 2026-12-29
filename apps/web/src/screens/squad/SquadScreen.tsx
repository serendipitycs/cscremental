import { recruitName } from '@cscremental/content';
import {
	canChangeSquadJob,
	openSlots,
	squadCaseCount,
	squadIncomeMultiplier,
	squadLoadout,
	squadRank,
	num,
	type SquadJob,
} from '@cscremental/sim';
import { Choice } from '../../ui/Choice.tsx';
import { InfoTip } from '../../ui/InfoTip.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { Badge } from '../recruits/Badge.tsx';
import './squad.css';

const JOBS: readonly SquadJob[] = ['prizeMoney', 'scouting'];

/** The second squad: five unsigned recruits, one shared loadout, and this run's job. */
export function SquadScreen({ snapshot, content, dispatch }: ScreenProps) {
	const { state } = snapshot;
	const { multiplier, whole } = useFormat();
	const { squad } = state.run;
	const rank = squadRank(state, content);
	const jobs = JOBS.flatMap((job) => {
		const entry = [...content.squadJobs.values()].find((item) => item.job === job);
		return entry ? [{ value: job, label: entry.name, description: entry.description }] : [];
	});
	const chosen = jobs.find(({ value }) => value === squad?.job);
	const income = squadIncomeMultiplier(state, content);
	const cases = squadCaseCount(state, content);
	const loadout = squadLoadout(state, content);
	const slots = openSlots(state, content);
	const canChange = canChangeSquadJob(state);

	return (
		<div className="squad-screen">
			<section className="panel squad-intro" aria-labelledby="squad-intro-title">
				<h2 id="squad-intro-title">
					Second squad
					<InfoTip label="About the second squad">
						The best five recruits who weren't signed form a second squad. They work without you,
						and nobody has to aim. Pick their job at the start of each run: prize money while a new
						best circuit is in reach, or scouting when it isn't.
					</InfoTip>
				</h2>
				<p className="muted">Five unsigned recruits. They play without you.</p>
			</section>

			{squad ? (
				<>
					<section className="panel" aria-labelledby="squad-team-title">
						<h2 id="squad-team-title">Squad</h2>
						<ul className="squad-recruits">
							{squad.recruits.map((recruit) => {
								const alias = content.aliases.get(recruit.aliasId);
								const seat = alias?.role ?? 'entry';
								const trait = content.traits.get(recruit.traitId);
								return (
									<li key={recruit.aliasId}>
										<Badge aliasId={recruit.aliasId} seat={seat} rank={rank} frame={null} />
										<div>
											<h3>{recruitName(content, recruit.aliasId, seat)}</h3>
											<p className="muted">
												{alias?.alias ? content.seats.get(seat)?.name : seat} · likes{' '}
												{recruit.favouriteSlot}
												{trait ? ` · ${trait.name}` : ''}
											</p>
										</div>
									</li>
								);
							})}
						</ul>
					</section>

					<section className="panel" aria-labelledby="squad-job-title">
						<h2 id="squad-job-title">This run</h2>
						<p>
							Rank {rank.name}.{' '}
							{squad.job === 'prizeMoney'
								? `They add ${multiplier(income)} team income.`
								: `They find ${whole(num(cases))} extra ${cases === 1 ? 'case' : 'cases'} after the first cup.`}
						</p>
						{canChange ? (
							<div className="squad-choice">
								<Choice
									label="Job"
									value={squad.job}
									options={jobs.map(({ value, label }) => ({ value, label }))}
									onChange={(job) => dispatch({ type: 'setSquadJob', job })}
								/>
								{chosen?.description && (
									<InfoTip label="About this job" align="end">
										{chosen.description}
									</InfoTip>
								)}
							</div>
						) : (
							<p className="squad-choice">
								<span>
									<strong>{chosen?.label ?? squad.job}.</strong> The job stays until the next run.
								</span>
								{chosen?.description && (
									<InfoTip label="About this job" align="end">
										{chosen.description}
									</InfoTip>
								)}
							</p>
						)}
						<div className="squad-choice">
							<Choice
								label="Preferred job"
								value={state.permanent.squadJob ?? 'decide'}
								options={[
									{ value: 'decide', label: 'Decide' },
									...jobs.map(({ value, label }) => ({ value, label })),
								]}
								onChange={(value) =>
									dispatch({
										type: 'preferSquadJob',
										job: value === 'decide' ? null : value,
									})
								}
							/>
							<InfoTip label="About the preferred job" align="end">
								New runs start with this job. On Decide, it's prize money if the team starts out
								strong enough to match your best circuit, and scouting otherwise.
							</InfoTip>
						</div>
					</section>

					<section className="panel" aria-labelledby="squad-loadout-title">
						<h2 id="squad-loadout-title">
							Shared loadout
							<InfoTip label="About the shared loadout">
								The squad uses the best copies the first team isn't wearing. A spare gold still
								counts.
							</InfoTip>
						</h2>
						<ul className="squad-loadout">
							{slots.map((slot, index) => {
								const copy = loadout[index];
								const item = copy && content.items.get(copy.itemId);
								return (
									<li key={slot}>
										<strong>{slot}</strong>
										<span>
											{item
												? `${item.name} · ${item.rarity} · ${copy.stars} star${copy.stars === 1 ? '' : 's'}`
												: 'Empty'}
										</span>
									</li>
								);
							})}
						</ul>
					</section>
				</>
			) : (
				<section className="panel">
					<p>Sign this run's team, and the unused recruits will form the squad.</p>
				</section>
			)}
		</div>
	);
}
