import { formatReadyIn } from '@cscremental/format';
import {
	computeStats,
	countOf,
	num,
	TICKS_PER_SECOND,
	upgradeCost,
	type Num,
} from '@cscremental/sim';
import { useMemo } from 'react';
import { groupCopies } from '../group-copies.ts';
import { ItemTile } from './ItemTile.tsx';
import { PriceButton } from './PriceButton.tsx';
import type { ScreenProps } from './screens.ts';
import { useFormat } from './use-format.ts';

/** Plays the placeholder content until the real screens cover it. */
export function TestBench({ snapshot, content, dispatch }: ScreenProps) {
	const { state, lastDropId } = snapshot;
	const { run, permanent } = state;
	const { amount } = useFormat();
	const stats = computeStats(state, content);
	const owned = useMemo(() => groupCopies(permanent.inventory), [permanent.inventory]);
	const readyIn = (price: Num) =>
		formatReadyIn({ price, money: run.money, perSecond: stats.passiveIncome });

	return (
		<>
			<p className="muted">Technical preview. All content is placeholder.</p>

			<section className="panel bench-action">
				<div>
					<h2>Run</h2>
					<p className="muted">
						Run time <span className="number">{Math.floor(run.tick / TICKS_PER_SECOND)}s</span>.
						Money and upgrades are cleared by a new run.
					</p>
				</div>
				<button
					type="button"
					className="primary"
					onClick={() => dispatch({ type: 'manualAction' })}
				>
					Manual action (+{amount(stats.manualIncome)})
				</button>
			</section>

			<div className="columns">
				<section className="panel">
					<h2>Upgrades</h2>
					<ul>
						{[...content.upgrades.values()].map((upgrade) => {
							const level = countOf(run.upgradeLevels, upgrade.id);
							const cost = upgradeCost(upgrade, level);
							const maxed = upgrade.maxLevel !== undefined && level >= upgrade.maxLevel;
							return (
								<li key={upgrade.id}>
									<div>
										<h3>
											{upgrade.name} <span className="muted number">level {level}</span>
										</h3>
										<p className="muted">{upgrade.description}</p>
									</div>
									<PriceButton
										action={`Buy ${upgrade.name}`}
										price={maxed ? 'Max' : amount(cost)}
										note={maxed ? null : readyIn(cost)}
										disabled={maxed || run.money.lt(cost)}
										onClick={() => dispatch({ type: 'buyUpgrade', upgradeId: upgrade.id })}
									/>
								</li>
							);
						})}
					</ul>
					<button type="button" onClick={() => dispatch({ type: 'startNewRun' })}>
						Start new run
					</button>
				</section>

				<section className="panel">
					<h2>Cases</h2>
					<ul>
						{[...content.cases.values()].map((lootCase) => (
							<li key={lootCase.id}>
								<div>
									<h3>{lootCase.name}</h3>
									<p className="muted">{lootCase.description}</p>
								</div>
								<PriceButton
									action={`Open ${lootCase.name}`}
									price={amount(num(lootCase.price))}
									note={readyIn(num(lootCase.price))}
									disabled={run.money.lt(lootCase.price)}
									onClick={() => dispatch({ type: 'openCase', caseId: lootCase.id })}
								/>
							</li>
						))}
					</ul>
					<p role="status">
						{lastDropId !== null && `Dropped ${content.items.get(lastDropId)?.name ?? lastDropId}`}
					</p>
				</section>
			</div>

			<section className="panel">
				<h2>Inventory</h2>
				{owned.length === 0 ? (
					<p className="muted">Empty. Items stay when you start a new run.</p>
				) : (
					<ul className="item-grid" data-testid="inventory">
						{owned.map(({ itemId, stars, count }) => {
							const item = content.items.get(itemId);
							return (
								<li key={`${itemId}/${stars}`}>
									<ItemTile
										name={item?.name ?? itemId}
										rarity={item?.rarity ?? 'blue'}
										stars={stars}
										count={count}
									/>
								</li>
							);
						})}
					</ul>
				)}
			</section>
		</>
	);
}
