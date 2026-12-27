import { useMemo, useSyncExternalStore } from 'react';
import { formatNum } from '@cscremental/format';
import { computeStats, countOf, num, TICKS_PER_SECOND, upgradeCost } from '@cscremental/sim';
import type { GameSession } from './game/session.ts';
import { groupCopies } from './group-copies.ts';
import { OtherTabScreen } from './OtherTabScreen.tsx';
import { SavePanel } from './SavePanel.tsx';

/** A test bench for the simulation, content and saves. The real game screens replace it. */
export function App({ session, onPlayHere }: { session: GameSession; onPlayHere: () => void }) {
	const { state, savedAt, saveError, stopped, lastDropId } = useSyncExternalStore(
		session.subscribe,
		session.getSnapshot,
	);
	const { content } = session;
	const { run, permanent } = state;
	const stats = computeStats(state, content);
	const owned = useMemo(() => groupCopies(permanent.inventory), [permanent.inventory]);

	if (stopped) {
		const unsavedText = saveError === null ? undefined : session.exportText();
		return <OtherTabScreen onPlayHere={onPlayHere} unsavedText={unsavedText} />;
	}

	return (
		<main>
			<header>
				<h1>CSCREMENTAL</h1>
				<p className="muted">Technical preview. All content is placeholder.</p>
			</header>

			<section className="panel money">
				<h2>Money</h2>
				<p className="amount" data-testid="money">
					{formatNum(run.money)}
				</p>
				<p className="muted">
					{formatNum(stats.passiveIncome)} per second, run time{' '}
					{Math.floor(run.tick / TICKS_PER_SECOND)}s
				</p>
				<button
					type="button"
					className="primary"
					onClick={() => session.dispatch({ type: 'manualAction' })}
				>
					Manual action (+{formatNum(stats.manualIncome)})
				</button>
			</section>

			<div className="columns">
				<section className="panel">
					<h2>Run</h2>
					<p className="muted">Cleared by a new run.</p>
					<ul>
						{[...content.upgrades.values()].map((upgrade) => {
							const level = countOf(run.upgradeLevels, upgrade.id);
							const cost = upgradeCost(upgrade, level);
							const maxed = upgrade.maxLevel !== undefined && level >= upgrade.maxLevel;
							return (
								<li key={upgrade.id}>
									<div>
										<strong>{upgrade.name}</strong> <span className="muted">level {level}</span>
										<p className="muted">{upgrade.description}</p>
									</div>
									<button
										type="button"
										aria-label={`Buy ${upgrade.name}`}
										disabled={maxed || run.money.lt(cost)}
										onClick={() => session.dispatch({ type: 'buyUpgrade', upgradeId: upgrade.id })}
									>
										{maxed ? 'Max' : formatNum(cost)}
									</button>
								</li>
							);
						})}
					</ul>
					<button type="button" onClick={() => session.dispatch({ type: 'startNewRun' })}>
						Start new run
					</button>
				</section>

				<section className="panel">
					<h2>Permanent</h2>
					<p className="muted">Kept across runs.</p>
					<ul>
						{[...content.cases.values()].map((lootCase) => (
							<li key={lootCase.id}>
								<div>
									<strong>{lootCase.name}</strong>
									<p className="muted">{lootCase.description}</p>
								</div>
								<button
									type="button"
									aria-label={`Open ${lootCase.name}`}
									disabled={run.money.lt(lootCase.price)}
									onClick={() => session.dispatch({ type: 'openCase', caseId: lootCase.id })}
								>
									{formatNum(num(lootCase.price))}
								</button>
							</li>
						))}
					</ul>
					<p role="status">
						{lastDropId !== null && `Dropped ${content.items.get(lastDropId)?.name ?? lastDropId}`}
					</p>
					<h3>Inventory</h3>
					{owned.length === 0 ? (
						<p className="muted">Empty</p>
					) : (
						<ul data-testid="inventory">
							{owned.map(({ itemId, stars, count }) => {
								const item = content.items.get(itemId);
								return (
									<li key={`${itemId}/${stars}`}>
										<div>
											<span>{item?.name ?? itemId}</span>
											<p className="muted">
												{item?.rarity}, {stars} {stars === 1 ? 'star' : 'stars'}
												{item?.seasonId && `, ${item.seasonId}`}
											</p>
										</div>
										<span>{count}</span>
									</li>
								);
							})}
						</ul>
					)}
				</section>

				<SavePanel session={session} savedAt={savedAt} saveError={saveError} />
			</div>

			<footer className="muted">
				Content loaded: items {content.items.size}, cases {content.cases.size}, upgrades{' '}
				{content.upgrades.size}, tree nodes {content.tree.size}
			</footer>
		</main>
	);
}
