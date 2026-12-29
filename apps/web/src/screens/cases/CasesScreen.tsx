import type { Case, Content } from '@cscremental/content';
import { formatReadyIn, formatWait } from '@cscremental/format';
import {
	casePrice,
	caseStock,
	countOf,
	currentSeason,
	dropChances,
	hasTreeUnlock,
	isTourCase,
	openSlots,
	RESTOCK_SECONDS,
	SEATS,
	ticksUntilRestock,
	TICKS_PER_SECOND,
	type Command,
	type OwnedCopy,
	type SlotId,
} from '@cscremental/sim';
import { useState, useSyncExternalStore } from 'react';
import { expectedIncome } from '../../game/recent-shooting.ts';
import { Choice } from '../../ui/Choice.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { InfoTip } from '../../ui/InfoTip.tsx';
import { PriceButton } from '../../ui/PriceButton.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { CaseArt } from './CaseArt.tsx';
import './cases.css';
import { DropSummary } from './DropSummary.tsx';
import { rarityChances } from './chances.ts';
import { Odds } from './Odds.tsx';
import { OpeningDialog, type Opening } from './OpeningDialog.tsx';
import { bestCopy } from './summary.ts';
import { unseenDrops } from './unseen-drops.ts';

/** Offered besides 1 once the tree unlocks bulk opening, or what is left when that is less. */
const BULK_BUY = 10;
const SIGN_FIRST = 'Cases go on sale once your whole team is signed.';

export function CasesScreen({ snapshot, content, dispatch }: ScreenProps) {
	const { state } = snapshot;
	const { run, permanent } = state;
	const { amount } = useFormat();
	const [chosenId, setChosenId] = useState('');
	const [opening, setOpening] = useState<Opening | null>(null);
	const [refused, setRefused] = useState(false);

	const waitingFor = (caseId: string) => countOf(permanent.unopenedCases, caseId);
	const cases = [...content.cases.values()].filter(
		({ id }) => waitingFor(id) > 0 || casePrice(state, content, id) !== null,
	);
	const chosen =
		cases.find(({ id }) => id === chosenId) ??
		cases.find(({ id }) => waitingFor(id) > 0) ??
		cases[0];
	const waiting = chosen ? waitingFor(chosen.id) : 0;
	// The case of a past Tour can still be opened, but never bought again.
	const isPastTour =
		chosen !== undefined &&
		isTourCase(content, chosen.id) &&
		currentSeason(state, content)?.caseId !== chosen.id;
	// After the first ascension, this is the only thing that keeps other cases off sale.
	const needsTeam = permanent.ascensions > 0 && SEATS.some((seat) => run.recruits[seat] === null);
	const canBulk = hasTreeUnlock(state, content, 'bulkOpening');
	const perSecond = expectedIncome(snapshot, content);
	const stock = caseStock(state);
	const restock = ticksUntilRestock(state);
	const bulkCount = Math.min(BULK_BUY, stock ?? Infinity);
	const buyCounts = canBulk && bulkCount > 1 ? [1, bulkCount] : [1];

	const send = (command: Command) => {
		const result = dispatch(command);
		setRefused(!result.ok);
		return result;
	};

	const showOpening = (
		lootCase: Case,
		copies: OwnedCopy[],
		upgradedIds: number[],
		inventory: readonly OwnedCopy[],
		chance: number,
	) => {
		const best = bestCopy(copies, content);
		if (!best) return;
		setChosenId(lootCase.id);
		setOpening({
			id: best.id,
			lootCase,
			drops: { copies, upgradedIds },
			inventory,
			chance,
		});
	};

	const open = (lootCase: Case, count: number) => {
		const chances = rarityChances(dropChances(state, content, lootCase), content);
		// Opening one at a time keeps the same drops as clicking Open case, without the tree unlock.
		if (count > 1 && !canBulk) {
			const copies: OwnedCopy[] = [];
			const upgradedIds: number[] = [];
			let inventory = state.permanent.inventory;
			unseenDrops.ignoreDuring(() => {
				for (let opened = 0; opened < count; opened++) {
					const result = send({ type: 'openCases', caseId: lootCase.id, count: 1 });
					if (!result.ok) break;
					copies.push(
						...result.events.flatMap((event) => (event.type === 'casesOpened' ? event.copies : [])),
					);
					upgradedIds.push(
						...result.events.flatMap((event) =>
							event.type === 'copyUpgraded' ? event.copy.id : [],
						),
					);
					inventory = result.state.permanent.inventory;
				}
			});
			const best = bestCopy(copies, content);
			if (!best) return;
			showOpening(
				lootCase,
				copies,
				upgradedIds,
				inventory,
				chances[content.items.get(best.itemId)?.rarity ?? 'blue'],
			);
			return;
		}
		const result = unseenDrops.ignoreDuring(() =>
			send({ type: 'openCases', caseId: lootCase.id, count }),
		);
		if (!result.ok) return;
		const copies = result.events.flatMap((event) =>
			event.type === 'casesOpened' ? event.copies : [],
		);
		const best = bestCopy(copies, content);
		if (!best) return;
		showOpening(
			lootCase,
			copies,
			result.events.flatMap((event) => (event.type === 'copyUpgraded' ? event.copy.id : [])),
			result.state.permanent.inventory,
			chances[content.items.get(best.itemId)?.rarity ?? 'blue'],
		);
	};

	return (
		<>
			<CoachDrops
				inventory={permanent.inventory}
				content={content}
				openSlots={openSlots(state, content)}
			/>

			{cases.length > 1 && chosen && (
				<Choice
					label="Case"
					value={chosen.id}
					options={cases.map(({ id, name }) => ({
						value: id,
						label: waitingFor(id) > 0 ? `${name} (${waitingFor(id)})` : name,
					}))}
					onChange={setChosenId}
				/>
			)}

			{chosen ? (
				<div className="cases-layout">
					<section className="panel case-stand">
						<CaseArt caseId={chosen.id} />
						<div className="case-about">
							<h2>{chosen.name}</h2>
							<p className="muted">{chosen.description}</p>
						</div>
						<p className="case-waiting">
							<span className="amount">{waiting}</span> <span className="label">to open</span>
						</p>
						<div className="case-actions">
							<button
								type="button"
								className="primary"
								disabled={waiting === 0}
								onClick={() => open(chosen, 1)}
							>
								Open case
							</button>
							{waiting > 1 && (
								<button type="button" onClick={() => open(chosen, waiting)}>
									Open all {waiting}
								</button>
							)}
							{buyCounts.map((count) => {
								const price = casePrice(state, content, chosen.id, count);
								return (
									price && (
										<PriceButton
											key={count}
											action={`Buy ${count} ${chosen.name}`}
											price={amount(price)}
											note={
												stock === 0
													? 'Out of stock'
													: run.money.gte(price)
														? `Buy ${count}`
														: (formatReadyIn({ price, money: run.money, perSecond }) ??
															`Buy ${count}`)
											}
											disabled={stock === 0 || run.money.lt(price)}
											onClick={() => send({ type: 'buyCases', caseId: chosen.id, count })}
										/>
									)
								);
							})}
						</div>
						{needsTeam && !isPastTour && <p className="muted">{SIGN_FIRST}</p>}
						{isPastTour && <p className="muted">Only on sale during its Tour.</p>}
						{!isPastTour && stock !== null && restock !== null && (
							<p className="case-stock">
								<strong className="number">{stock}</strong> in the shop. Next case in{' '}
								<span className="number">{formatWait(restock / TICKS_PER_SECOND)}</span>
								<InfoTip label="About the shop" align="end">
									The shop gets one case every {RESTOCK_SECONDS} seconds you play. What you don’t
									buy stays until you ascend.
								</InfoTip>
							</p>
						)}
						<p className="error" role="status">
							{refused && 'That didn’t work, and nothing was spent. Try again in a moment.'}
						</p>
					</section>
					<Odds state={state} content={content} lootCase={chosen} />
				</div>
			) : (
				<section className="unbuilt">
					<Icon name="cases" />
					<p>
						{needsTeam
							? SIGN_FIRST
							: 'No cases right now. Winning cups and reaching a new best circuit give free ones.'}
					</p>
				</section>
			)}

			{opening && (
				<OpeningDialog
					opening={opening}
					content={content}
					openSlots={openSlots(state, content)}
					left={waitingFor(opening.lootCase.id)}
					onOpenNext={() => open(opening.lootCase, 1)}
					onClose={() => setOpening(null)}
				/>
			)}
		</>
	);
}

/**
 * What the Coach opened since the player last looked. The list doesn't change while it is on screen,
 * so a drop that arrives just before the click on "Got it" is offered next instead of vanishing.
 */
function CoachDrops(props: {
	inventory: readonly OwnedCopy[];
	content: Content;
	openSlots: readonly SlotId[];
}) {
	const unseen = useSyncExternalStore(unseenDrops.subscribe, unseenDrops.get);
	const [shown, setShown] = useState(unseen);
	const newer = unseen.copies.length - shown.copies.length;

	if (shown.copies.length === 0) {
		return newer > 0 ? (
			<button type="button" className="coach-newer" onClick={() => setShown(unseen)}>
				The Coach opened {newer === 1 ? 'a case' : `${newer} cases`}. See what dropped
			</button>
		) : null;
	}
	return (
		<section className="panel" aria-labelledby="coach-drops">
			<div>
				<h2 id="coach-drops">Opened by the Coach</h2>
				<p className="muted">
					{shown.copies.length === 1 ? '1 case' : `${shown.copies.length} cases`} since you were
					last here, right after ascending. Everything is in your inventory.
				</p>
			</div>
			<DropSummary drops={shown} {...props} />
			<button
				type="button"
				className="primary coach-dismiss"
				onClick={() => {
					unseenDrops.dismiss(shown);
					setShown({ copies: [], upgradedIds: [] });
				}}
			>
				Got it
			</button>
		</section>
	);
}
