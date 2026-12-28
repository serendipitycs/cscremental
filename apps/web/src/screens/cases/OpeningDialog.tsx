import type { Case, Content } from '@cscremental/content';
import { RARITIES, type OwnedCopy, type SlotId } from '@cscremental/sim';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ItemIcon } from '../../art/items/ItemIcon.tsx';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import { StarRating } from '../../ui/ItemTile.tsx';
import { CaseArt } from './CaseArt.tsx';
import { DropSummary } from './DropSummary.tsx';
import { formatChance } from './chances.ts';
import { rarityRank, revealSteps, type RevealStep } from './reveal.ts';
import { bestCopy, summarize, type Drops } from './summary.ts';
import { useReducedMotion } from './use-reduced-motion.ts';
import { WEAR_DIGITS } from './wear.ts';
import { WearGauge } from './WearGauge.tsx';

export interface Opening {
	/** Different for every opening, so the animation starts again. */
	readonly id: number;
	readonly lootCase: Case;
	readonly drops: Drops;
	readonly inventory: readonly OwnedCopy[];
	/** The chance of the best drop's rarity when the case was opened. */
	readonly chance: number;
}

interface Props {
	opening: Opening;
	content: Content;
	openSlots: readonly SlotId[];
	/** Cases of this kind that are left. */
	left: number;
	onOpenNext: () => void;
	onClose: () => void;
}

const PHASES: readonly RevealStep['phase'][] = ['climb', 'open', 'item', 'wear', 'done'];

/** By rarity, from blue to gold. */
const SPARKS = [0, 8, 18, 30, 48];
const RINGS = [0, 0, 1, 2, 3];

/**
 * Covers the game while a case opens. The items are already in the inventory, so skipping or
 * closing it never loses anything.
 */
export function OpeningDialog(props: Props) {
	const { opening, onClose } = props;
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		// No cleanup, because closing it would also report that the player closed it.
		if (dialog.current?.open === false) dialog.current.showModal();
	}, []);

	return (
		<dialog ref={dialog} className="opening" aria-label={opening.lootCase.name} onClose={onClose}>
			<Reveal key={opening.id} {...props} onClose={() => dialog.current?.close()} />
		</dialog>
	);
}

function Reveal({ opening, content, openSlots, left, onOpenNext, onClose }: Props) {
	const { lootCase, drops, inventory, chance } = opening;
	const { copies } = drops;
	const best = bestCopy(copies, content);
	const item = best && content.items.get(best.itemId);
	const rarity = item?.rarity ?? 'blue';
	const isBulk = copies.length > 1;

	const steps = useMemo(() => revealSteps(rarity, copies.length), [rarity, copies.length]);
	const reducedMotion = useReducedMotion();
	const [index, setIndex] = useState(reducedMotion ? steps.length - 1 : 0);
	const step = steps[index]!;
	const done = step.phase === 'done';
	const skip = () => setIndex(steps.length - 1);

	// All timers start together, so a slow frame doesn't delay the later steps.
	useEffect(() => {
		if (done) return;
		let start = 0;
		const timers = steps.map((step, index) => {
			const timer = setTimeout(() => setIndex(index), start);
			if (step.phase !== 'done') start += step.ms;
			return timer;
		});
		return () => timers.forEach(clearTimeout);
	}, [steps, done]);

	// Screen readers then read the result. No button gets the focus, so pressing a key twice to skip
	// can't open the next case.
	const result = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (done) result.current?.focus();
	}, [done]);

	const rank = rarityRank(rarity);
	const lit = step.phase === 'climb' ? step.lit : rank + 1;
	const reached = (phase: RevealStep['phase']) =>
		PHASES.indexOf(step.phase) >= PHASES.indexOf(phase);
	const shownFrom = (phase: RevealStep['phase']) => (reached(phase) ? 'shown' : 'not-yet');
	const digits = step.phase === 'wear' ? step.digits : done ? WEAR_DIGITS : 0;
	const improved = useMemo(
		() => summarize(drops, inventory, content).improved,
		[drops, inventory, content],
	);

	return (
		<div
			className={`reveal rarity-${RARITIES[Math.max(lit, 1) - 1]} reveal-${step.phase}`}
			data-testid="reveal"
			data-phase={step.phase}
			style={{ '--heat': lit / RARITIES.length } as CSSProperties}
			onClick={done ? undefined : skip}
			onKeyDown={(event) => {
				if (done || event.key !== 'Escape') return;
				event.preventDefault();
				skip();
			}}
		>
			<div className="reveal-light" />
			<header>
				<p className="label">{lootCase.name}</p>
				{!done && (
					<button type="button" autoFocus onClick={skip}>
						Skip
					</button>
				)}
			</header>

			{!(isBulk && done) && (
				<div className="reveal-scene">
					{reached('open') && rank >= rarityRank('pink') && <div className="reveal-rays" />}
					{step.phase === 'open' && <div className="reveal-beam" />}
					<div
						className="reveal-case"
						data-beat={lit === 0 ? 'land' : lit % 2 === 1 ? 'odd' : 'even'}
					>
						<CaseArt caseId={lootCase.id} lit={lit} open={reached('open')} />
					</div>
					{reached('open') && <Burst rank={rank} />}
					{!isBulk && item && (
						<div className={`reveal-item ${shownFrom('item')}`}>
							<ItemIcon itemId={item.id} />
						</div>
					)}
				</div>
			)}

			{isBulk ? (
				done && (
					<div className="reveal-summary" ref={result} tabIndex={-1}>
						<h2>{copies.length} cases opened</h2>
						<DropSummary {...{ drops, inventory, content, openSlots }} />
					</div>
				)
			) : (
				<div className="reveal-result" ref={result} tabIndex={-1}>
					{best && item && (
						<>
							<div className={`reveal-name ${shownFrom('item')}`}>
								<p>
									<RarityMark rarity={rarity} /> <span className="rarity-name">{rarity}</span>{' '}
									<span className="muted">
										({formatChance(chance)} chance) · {item.slot}
									</span>
								</p>
								<h2>{item.name}</h2>
								<StarRating stars={best.stars} />
							</div>
							<div className={shownFrom('wear')}>
								<WearGauge wear={best.wear} digits={digits} />
							</div>
							{!openSlots.includes(item.slot) && (
								<p className={`muted ${shownFrom('done')}`}>
									This slot is locked, so the item doesn’t multiply income yet.
								</p>
							)}
							{improved.length > 0 && (
								<p className={`reveal-improved ${shownFrom('done')}`}>
									{improved
										.map(({ item, copy }) => `${item.name} improved to ${copy.stars} stars`)
										.join(', ')}
								</p>
							)}
						</>
					)}
				</div>
			)}

			<footer className={shownFrom('done')}>
				{!isBulk && left > 0 && (
					<button type="button" className="primary" onClick={onOpenNext}>
						Open next ({left} left)
					</button>
				)}
				<button type="button" className={isBulk || left === 0 ? 'primary' : ''} onClick={onClose}>
					Done
				</button>
			</footer>
		</div>
	);
}

/** Sparks and rings that fly out of the opening case. Common drops have none. */
function Burst({ rank }: { rank: number }) {
	const sparks = SPARKS[rank]!;
	return (
		<div className="burst">
			{Array.from({ length: RINGS[rank]! }, (_, index) => (
				<b key={index} style={{ animationDelay: `${index * 160}ms` }} />
			))}
			{Array.from({ length: sparks }, (_, index) => {
				// The golden angle spreads them evenly without looking like a pattern.
				const angle = index * 137.5;
				const distance = 7 + ((index * 7) % 11);
				return (
					<i
						key={index}
						style={
							{
								'--angle': `${angle}deg`,
								'--distance': `${distance}rem`,
								animationDelay: `${(index % 6) * 35}ms`,
							} as CSSProperties
						}
					/>
				);
			})}
		</div>
	);
}
