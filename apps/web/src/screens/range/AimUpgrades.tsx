import type { Content } from '@cscremental/content';
import { formatReadyIn } from '@cscremental/format';
import {
	aimUpgradePrice,
	bodyHitPay,
	countOf,
	incomePerSecond,
	num,
	type GameState,
} from '@cscremental/sim';
import { PriceButton } from '../../ui/PriceButton.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { upgradeGain } from './upgrade-gain.ts';

interface Props {
	state: GameState;
	content: Content;
	dispatch: ScreenProps['dispatch'];
	hasTeam: boolean;
}

export function AimUpgrades({ state, content, dispatch, hasTeam }: Props) {
	const { amount } = useFormat();
	const { money, upgradeLevels } = state.run;
	const { team, focus } = incomePerSecond(state, content);
	const pay = bodyHitPay(state, content);
	const upgrades = [...content.aimUpgrades.values()].sort((a, b) =>
		num(a.baseCost).cmp(b.baseCost),
	);

	return (
		<section className="panel">
			<h2>Range upgrades</h2>
			<p className="muted">
				A body hit is worth <span className="number">{amount(pay)}</span>, a headshot double.
				{hasTeam && ' Once your Focus earns more than that, hits fill the Focus bar instead.'}
			</p>
			<ul>
				{upgrades.map((upgrade) => {
					const { id, name, description, maxLevel, requires } = upgrade;
					const level = countOf(upgradeLevels, id);
					const isMax = maxLevel !== undefined && level >= maxLevel;
					const missing = requires.find((other) => countOf(upgradeLevels, other) === 0);
					const price = aimUpgradePrice(state, upgrade);
					const gain = isMax ? null : upgradeGain(state, content, upgrade);
					const readyIn = formatReadyIn({ price, money, perSecond: team.add(focus) });
					const note =
						missing !== undefined
							? `needs ${content.aimUpgrades.get(missing)?.name ?? missing}`
							: (readyIn ?? `${amount(price.sub(money))} to go`);
					return (
						<li key={id}>
							<div>
								<h3>
									{name} {maxLevel !== 1 && <span className="muted number">level {level}</span>}
								</h3>
								<p className="muted">{description}</p>
								{gain?.kind === 'hit-pay' && (
									<p className="range-gain number">
										{amount(gain.now)} → {amount(gain.next)} a hit
									</p>
								)}
								{gain?.kind === 'focus-covers' && (
									<p className="muted">Hits fill Focus instead, so this doesn’t raise income.</p>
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
