import { recruitName, type Content, type Seat } from '@cscremental/content';
import { formatReadyIn } from '@cscremental/format';
import {
	incomePerSecond,
	isSeatOpen,
	num,
	type GameState,
	type Num,
	type Recruit,
} from '@cscremental/sim';
import { useState } from 'react';
import { Choice } from '../../ui/Choice.tsx';
import { PriceButton } from '../../ui/PriceButton.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { nextMilestone, trainingOffer, type TrainingAmount } from './training.ts';

const AMOUNTS = [
	{ value: '1', label: '1' },
	{ value: '10', label: '10' },
	{ value: 'max', label: 'Max' },
] as const;

interface Props {
	state: GameState;
	content: Content;
	dispatch: ScreenProps['dispatch'];
}

export function TrainingPanel({ state, content, dispatch }: Props) {
	const [levels, setLevels] = useState<TrainingAmount>('1');
	const { team, focus } = incomePerSecond(state, content);
	const perSecond = team.add(focus);
	return (
		<section className="panel cups-training" aria-labelledby="cups-training-title">
			<header>
				<h2 id="cups-training-title">Training</h2>
				<Choice label="Levels at once" value={levels} options={AMOUNTS} onChange={setLevels} />
			</header>
			<ul>
				{[...content.seats.values()].map((seat) => {
					const recruit = state.run.recruits[seat.id];
					return (
						<li key={seat.id}>
							{recruit ? (
								<TrainingRow {...{ state, content, dispatch, seat, recruit, levels, perSecond }} />
							) : (
								<EmptySeat state={state} content={content} seat={seat} />
							)}
						</li>
					);
				})}
			</ul>
		</section>
	);
}

interface RowProps extends Props {
	seat: Seat;
	recruit: Recruit;
	levels: TrainingAmount;
	perSecond: Num;
}

function TrainingRow(props: RowProps) {
	const { state, content, dispatch, seat, recruit, levels, perSecond } = props;
	const { amount, multiplier } = useFormat();
	const { money } = state.run;
	const name = recruitName(content, recruit.aliasId, seat.id);
	const milestone = nextMilestone(seat, recruit.trainingLevel);
	const offer = trainingOffer(state, content, seat.id, levels);
	const affordable = offer !== null && money.gte(offer.price);
	return (
		<>
			<div className="cups-recruit">
				<h3>
					{name} <span className="muted">{seat.name}</span>
				</h3>
				<p>
					<span className="number">Level {recruit.trainingLevel}</span>
					{offer?.gain.gt(0) && (
						<span className="number cups-gain"> +{amount(offer.gain)} per second</span>
					)}
				</p>
				<div className="cups-milestone">
					<div aria-hidden="true">
						<div style={{ transform: `scaleX(${milestone?.progress ?? 1})` }} />
					</div>
					<small className="muted">
						{milestone
							? `${multiplier(num(milestone.multiplier))} income at level ${milestone.level}`
							: 'Every milestone reached'}
					</small>
				</div>
			</div>
			{offer && (
				<PriceButton
					action={`Train ${name}`}
					price={amount(offer.price)}
					note={
						affordable
							? `+${offer.levels} ${offer.levels === 1 ? 'level' : 'levels'}`
							: formatReadyIn({ price: offer.price, money, perSecond })
					}
					disabled={!affordable}
					onClick={() =>
						dispatch({
							type: 'train',
							seat: seat.id,
							levels: levels === 'max' ? 'max' : offer.levels,
						})
					}
				/>
			)}
		</>
	);
}

function EmptySeat({ state, content, seat }: { state: GameState; content: Content; seat: Seat }) {
	if (isSeatOpen(state, content, seat.id)) {
		return (
			<>
				<div className="cups-recruit">
					<h3>{seat.name}</h3>
					<p className="muted">Open. Sign a recruit to start earning.</p>
				</div>
				<a className="cups-link" href="#team/recruits">
					Choose
				</a>
			</>
		);
	}
	return (
		<div className="cups-recruit cups-locked">
			<h3>{seat.name}</h3>
			<p className="muted">{opensAfterText(content, seat)}</p>
		</div>
	);
}

function opensAfterText({ cups, aimUpgrades }: Content, { opensAfter }: Seat): string {
	if (opensAfter?.kind === 'cup')
		return `Opens when you win the ${cups.get(opensAfter.cupId)?.name}`;
	if (opensAfter)
		return `Opens with ${aimUpgrades.get(opensAfter.aimUpgradeId)?.name} in the range`;
	return 'Locked';
}
