import type { AimUpgrade, Content } from '@cscremental/content';
import { formatReadyIn } from '@cscremental/format';
import {
	aimUpgradePrice,
	countOf,
	isSeatOpen,
	type GameState,
	type Num,
	type SeatId,
} from '@cscremental/sim';
import type { MouseEvent } from 'react';
import { InfoTip } from '../../ui/InfoTip.tsx';
import { PriceButton } from '../../ui/PriceButton.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { lastGain, upgradeGain } from './upgrade-gain.ts';
import { gainLine, noGainReason } from './upgrade-text.ts';
import { UpgradeIcon } from './UpgradeIcon.tsx';

interface Props {
	upgrade: AimUpgrade;
	state: GameState;
	content: Content;
	perSecond: Num;
	dispatch: ScreenProps['dispatch'];
	isMax: boolean;
	/** Whether the player has stopped clicking since it was bought out. */
	isSettled: boolean;
}

export function UpgradeRow(props: Props) {
	const { upgrade, state, content, perSecond, dispatch, isMax, isSettled } = props;
	const { amount } = useFormat();
	const { id, name, description, maxLevel, requires } = upgrade;
	const { money, upgradeLevels, recruits } = state.run;
	const level = countOf(upgradeLevels, id);
	const missing = requires.find((other) => countOf(upgradeLevels, other) === 0);
	const price = aimUpgradePrice(state, upgrade);
	const note =
		missing !== undefined
			? `needs ${content.aimUpgrades.get(missing)?.name ?? missing}`
			: (formatReadyIn({ price, money, perSecond }) ?? `${amount(price.sub(money))} to go`);

	const seats = state.permanent.ascensions === 0 ? seatsOpenedBy(content, id) : [];
	const seat = seatNames(content, seats);
	const waiting = seatNames(
		content,
		seats.filter((other) => isSeatOpen(state, content, other) && recruits[other] === null),
	);
	const gain = isMax ? lastGain(state, content, upgrade) : upgradeGain(state, content, upgrade);
	const line = waiting
		? { text: `${waiting} seat is open`, isGain: true }
		: gainLine(gain, isMax, amount);
	const reason = noGainReason(gain);

	function buy(event: MouseEvent<HTMLButtonElement>) {
		const row = event.currentTarget.closest('li');
		const result = dispatch({ type: 'buyAimUpgrade', aimUpgradeId: id });
		// The last level removes the button. A click without a pointer came from the keyboard, which
		// would lose its place.
		if (result.ok && level + 1 === maxLevel && event.detail === 0) {
			row?.querySelector<HTMLElement>('.info-tip-button')?.focus();
		}
	}

	return (
		<li
			className={['range-upgrade', isMax && 'is-bought', seat && 'is-special']
				.filter(Boolean)
				.join(' ')}
		>
			<InfoTip
				label={`About ${name}${seat && `, a special upgrade that opens the ${seat} seat`}`}
				icon={
					<>
						<UpgradeIcon id={id} />
						{seat && <Star />}
					</>
				}
			>
				<strong>{name}</strong>
				<span>{description}</span>
				{reason && <span className="muted">{reason}</span>}
				{seat && (
					<span className="range-special">
						<Star />
						<span>
							{isMax
								? `Opened the ${seat} seat. ${waiting && 'Sign a recruit on Team.'}`
								: `Opens the ${seat} seat, which starts the team.`}
						</span>
					</span>
				)}
			</InfoTip>
			<div className="range-upgrade-text">
				<h3>
					{name}
					{maxLevel !== 1 && (
						<>
							{' '}
							<span className="muted number" aria-hidden="true">
								Lv {level}
							</span>
							<span className="visually-hidden">level {level}</span>
						</>
					)}
				</h3>
				{line && (
					<p className={line.isGain && (!isMax || waiting) ? 'range-gain number' : 'muted number'}>
						{line.text}
					</p>
				)}
			</div>
			{!isMax && (
				<PriceButton
					action={`Buy ${name}`}
					price={amount(price)}
					note={note}
					disabled={missing !== undefined || money.lt(price)}
					onClick={buy}
				/>
			)}
			{isMax && waiting && isSettled && (
				<a className="range-recruit" href="#team/recruits">
					Recruit <small>on Team</small>
				</a>
			)}
			{isMax && !(waiting && isSettled) && (
				<span className="range-owned">{maxLevel === 1 ? 'Owned' : 'Max level'}</span>
			)}
		</li>
	);
}

/** Marks an upgrade that opens a new part of the game. */
function Star() {
	return (
		<svg className="range-star" viewBox="0 0 24 24" aria-hidden="true">
			<path d="m12 2.5 2.9 6.2 6.8.8-5 4.6 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.6 6.8-.8z" />
		</svg>
	);
}

function seatsOpenedBy(content: Content, upgradeId: string): SeatId[] {
	return [...content.seats.values()]
		.filter(
			({ opensAfter }) =>
				opensAfter?.kind === 'aimUpgrade' && opensAfter.aimUpgradeId === upgradeId,
		)
		.map(({ id }) => id);
}

function seatNames(content: Content, seats: readonly SeatId[]): string {
	return seats.map((seat) => content.seats.get(seat)?.name ?? seat).join(', ');
}
