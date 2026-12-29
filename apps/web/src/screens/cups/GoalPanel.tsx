import type { Content } from '@cscremental/content';
import { formatReadyIn, formatWait } from '@cscremental/format';
import {
	canAscend,
	cupBlocker,
	renownOnAscend,
	TICKS_PER_SECOND,
	type GameState,
	type Num,
} from '@cscremental/sim';
import type { ReactNode, Ref } from 'react';
import { Meter } from '../../ui/Meter.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { payoutProgress } from './ascension.ts';
import { cupName, cupRewards } from './cup-text.ts';
import { nextGoal } from './goal.ts';
import { savedShare } from './training.ts';

interface Props {
	state: GameState;
	content: Content;
	/** The income to expect, for the time until something is affordable. */
	perSecond: Num;
	headingRef: Ref<HTMLHeadingElement>;
	onEnterCup: () => void;
	onAscend: () => void;
}

interface GoalView {
	readonly title: string;
	readonly text: string;
	readonly rewards?: readonly string[];
	readonly meter?: ReactNode;
	readonly action?: ReactNode;
}

/** The first thing on the screen: what to do next, what it brings and how far away it is. */
export function GoalPanel(props: Props) {
	const { state, content, perSecond, headingRef, onEnterCup, onAscend } = props;
	const { amount, multiplier, whole } = useFormat();
	const goal = nextGoal(state, content);
	const { title, text, rewards = [], meter, action } = describe();

	return (
		<section className="panel cups-goal" aria-labelledby="cups-goal-title">
			<div className="cups-goal-text">
				<p className="label">Next goal</p>
				<h2 id="cups-goal-title" ref={headingRef} tabIndex={-1}>
					{title}
				</h2>
				<p>{text}</p>
				{rewards.length > 0 && (
					<ul className="cups-tags" aria-label="What it brings">
						{rewards.map((reward) => (
							<li key={reward} className="tag">
								{reward}
							</li>
						))}
					</ul>
				)}
			</div>
			{(meter ?? action) !== undefined && (
				<div className="cups-goal-action">
					{meter}
					{action}
				</div>
			)}
		</section>
	);

	function describe(): GoalView {
		switch (goal.kind) {
			case 'winCup': {
				const { cup, waiting } = goal;
				const elapsed = state.run.activeCup?.elapsedTicks ?? 0;
				const left = `${formatWait((cup.ticks - elapsed) / TICKS_PER_SECOND)} left`;
				return {
					title: `Win the ${cupName(cup, content)}`,
					// The rule of the cup, not whether the player shot in the last few seconds.
					text: cup.needsPlayer
						? 'This cup only moves on while you shoot, and it can’t be lost.'
						: 'Your team is playing. A cup can’t be lost, so just let it run.',
					rewards: cupRewards(state, content, cup.cupId, multiplier, cup.circuit),
					meter: (
						<Meter
							label={waiting ? 'Paused' : 'Playing'}
							value={elapsed / cup.ticks}
							text={left}
							tone="team"
						/>
					),
					action: waiting && <RangeLink>Shoot to continue</RangeLink>,
				};
			}
			case 'signRecruit': {
				const free = goal.price.lte(0);
				const [seat] = goal.seats;
				const seatName = content.seats.get(seat!)?.name ?? seat;
				return {
					title: goal.seats.length > 1 ? 'Sign your team' : `Sign a recruit for ${seatName}`,
					text: free
						? `${goal.seats.length} seats are open, and signing is free. The Coach signs his picks if nobody chooses.`
						: 'Recruits earn cash every second, also while you do nothing.',
					meter: free ? undefined : saving(goal.price),
					action: (
						<a className="cups-link primary" href="#team/recruits">
							Choose {goal.seats.length > 1 ? 'recruits' : 'a recruit'}
						</a>
					),
				};
			}
			case 'openSeat':
				return {
					title: `Open the ${content.seats.get(goal.seat)?.name ?? goal.seat} seat`,
					text: `Buy ${goal.upgrade.name} in the range. It opens the seat for your first recruit.`,
					meter: saving(goal.price),
					action: <RangeLink>Go to the range</RangeLink>,
				};
			case 'enterCup': {
				const { cup } = goal;
				const length = formatWait(cup.ticks / TICKS_PER_SECOND);
				const how = cup.needsPlayer
					? `Takes ${length} of shooting, because you play in this one.`
					: `Takes ${length}, and your team plays it without you.`;
				const coach =
					state.permanent.coachUnlocked && state.permanent.coachEnabled
						? ' The Coach enters it as soon as you have the fee.'
						: '';
				const orAscend = canAscend(state, content) ? ` ${ascendOffer()}` : '';
				return {
					title: `Enter the ${cupName(cup, content)}`,
					text: `${how} You can’t lose a cup.${coach}${orAscend}`,
					rewards: cupRewards(state, content, cup.cupId, multiplier, cup.circuit),
					meter: saving(cup.fee),
					action: (
						<button
							type="button"
							className="primary"
							disabled={cupBlocker(state, content) !== null}
							onClick={onEnterCup}
						>
							Enter for {amount(cup.fee)}
						</button>
					),
				};
			}
			case 'ascend':
				return {
					title: 'Ascend',
					text: 'This run is complete. Start over with a new team and Renown that you keep for good.',
					rewards: [`+${whole(renownOnAscend(state, content))} Renown`],
					action: (
						<button type="button" className="primary" onClick={onAscend}>
							See what changes
						</button>
					),
				};
			case 'none':
				return {
					title: 'Train your recruits',
					text: 'There is no cup to enter right now. Training raises your income in the meantime.',
				};
		}
	}

	function ascendOffer(): string {
		const renown = renownOnAscend(state, content);
		const progress = payoutProgress(state);
		if (progress?.startsIn) return `Ascending pays Renown in ${progress.startsIn}.`;
		if (renown.lte(0)) return '';
		const full = progress ? ` It pays in full in ${progress.fullIn}.` : '';
		return `Or ascend now for ${whole(renown)} Renown.${full}`;
	}

	function saving(price: Num): ReactNode {
		const { money } = state.run;
		return (
			<Meter
				label={`${amount(money)} of ${amount(price)}`}
				value={savedShare(money, price)}
				text={formatReadyIn({ price, money, perSecond }) ?? 'earn it by aiming'}
			/>
		);
	}
}

function RangeLink({ children }: { children: ReactNode }) {
	return (
		<a className="cups-link primary" href="#range">
			{children}
		</a>
	);
}
