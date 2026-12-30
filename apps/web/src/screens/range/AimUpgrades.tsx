import type { Content } from '@cscremental/content';
import { formatReadyIn } from '@cscremental/format';
import {
	aimUpgradePrice,
	bodyHitPay,
	countOf,
	isSeatOpen,
	num,
	type GameState,
	type Num,
	type SeatId,
} from '@cscremental/sim';
import { InfoTip } from '../../ui/InfoTip.tsx';
import { PriceButton } from '../../ui/PriceButton.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { upgradeGain } from './upgrade-gain.ts';
import { UpgradeIcon } from './UpgradeIcon.tsx';

interface Props {
	state: GameState;
	content: Content;
	perSecond: Num;
	dispatch: ScreenProps['dispatch'];
	focusUnlocked: boolean;
}

export function AimUpgrades({ state, content, perSecond, dispatch, focusUnlocked }: Props) {
	const { amount } = useFormat();
	const { money, upgradeLevels } = state.run;
	const pay = bodyHitPay(state, content);
	const upgrades = [...content.aimUpgrades.values()].sort((a, b) =>
		num(a.baseCost).cmp(b.baseCost),
	);

	return (
		<section className="panel">
			<h2>Range upgrades</h2>
			<p className="muted">
				A body hit is worth <span className="number">{amount(pay)}</span>, a headshot double.
				{focusUnlocked && ' Once your Focus earns more than that, hits fill the Focus bar instead.'}
			</p>
			<ul>
				{upgrades.map((upgrade) => {
					const { id, name, description, maxLevel, requires } = upgrade;
					const level = countOf(upgradeLevels, id);
					const isMax = maxLevel !== undefined && level >= maxLevel;
					const missing = requires.find((other) => countOf(upgradeLevels, other) === 0);
					const price = aimUpgradePrice(state, upgrade);
					const gain = isMax ? null : upgradeGain(state, content, upgrade);
					const readyIn = formatReadyIn({ price, money, perSecond });
					const note =
						missing !== undefined
							? `needs ${content.aimUpgrades.get(missing)?.name ?? missing}`
							: (readyIn ?? `${amount(price.sub(money))} to go`);
					const opened = seatsOpenedBy(content, id);
					const waiting = opened.filter(
						(seat) => isSeatOpen(state, content, seat) && state.run.recruits[seat] === null,
					);
					return (
						<li key={id} className="range-upgrade">
							<div>
								<h3>
									<InfoTip label={`About ${name}`} icon={<UpgradeIcon id={id} />}>
										<strong>{name}</strong>
										<span>{description}</span>
									</InfoTip>
									<span>
										{name} {maxLevel !== 1 && <span className="muted number">level {level}</span>}
									</span>
								</h3>
								{opened.length > 0 && state.permanent.ascensions === 0 && !isMax && (
									<p className="muted">
										Opens the {seatNames(content, opened)} seat, which starts the team.
									</p>
								)}
								{isMax && state.permanent.ascensions === 0 && waiting.length > 0 && (
									<p>
										The {seatNames(content, waiting)} seat is open.{' '}
										<a href="#team/recruits">Sign a recruit on Team</a>.
									</p>
								)}
								{gain?.kind === 'hit-pay' && (
									<p className="range-gain number">
										{amount(gain.now)} → {amount(gain.next)} a hit
									</p>
								)}
								{gain?.kind === 'focus-covers' && (
									<p className="muted">Hits fill Focus instead, so this doesn’t raise income.</p>
								)}
								{gain?.kind === 'subbed-out' && (
									<p className="muted">You’re subbed out, so this doesn’t raise income.</p>
								)}
							</div>
							{isMax ? (
								<span className="tag">{maxLevel === 1 ? 'Owned' : 'Max level'}</span>
							) : (
								<PriceButton
									action={`Buy ${name}`}
									price={amount(price)}
									note={note}
									disabled={missing !== undefined || money.lt(price)}
									onClick={() => dispatch({ type: 'buyAimUpgrade', aimUpgradeId: id })}
								/>
							)}
						</li>
					);
				})}
			</ul>
		</section>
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
