import type { Content, Item } from '@cscremental/content';
import { wearBand, type OwnedCopy, type SlotId } from '@cscremental/sim';
import { useMemo, type ReactNode } from 'react';
import { ItemIcon } from '../../art/items/ItemIcon.tsx';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import { ItemTile } from '../../ui/ItemTile.tsx';
import { summarize, type Drops, type DropStack } from './summary.ts';
import { formatWear } from './wear.ts';

interface Props {
	drops: Drops;
	/** The inventory now, for the stars of improved items. */
	inventory: readonly OwnedCopy[];
	content: Content;
	openSlots: readonly SlotId[];
}

/** Totals first, then what is worth a look. Nothing rare is ever cut off. */
export function DropSummary({ drops, inventory, content, openSlots }: Props) {
	const { totals, rare, mint, improved } = useMemo(
		() => summarize(drops, inventory, content),
		[drops, inventory, content],
	);
	const note = ({ slot }: Item, wear: number) => (
		<>
			{wearBand(wear)} <span className="number">{formatWear(wear)}</span>
			{!openSlots.includes(slot) && <span className="drop-slot-locked">Slot locked</span>}
		</>
	);
	const stackTile = ({ item, count, bestWear }: DropStack) => (
		<li key={item.id}>
			<ItemTile
				name={item.name}
				rarity={item.rarity}
				stars={1}
				count={count}
				art={<ItemIcon itemId={item.id} />}
				note={note(item, bestWear)}
			/>
		</li>
	);
	return (
		<div className="drop-summary">
			<ul className="drop-totals">
				{totals.map(({ rarity, count }) => (
					<li key={rarity} className={`rarity-${rarity}${count === 0 ? ' drop-total-none' : ''}`}>
						<RarityMark rarity={rarity} />
						<span className="number">{count}</span>
						<span className="rarity-name">{rarity}</span>
					</li>
				))}
			</ul>
			<Tiles title="Pink or better" empty="None this time.">
				{rare.map(stackTile)}
			</Tiles>
			<Tiles title="Factory New copies">{mint.map(stackTile)}</Tiles>
			<Tiles title="Improved items">
				{improved.map(({ item, copy }) => (
					<li key={item.id}>
						<ItemTile
							name={item.name}
							rarity={item.rarity}
							stars={copy.stars}
							art={<ItemIcon itemId={item.id} />}
							note={note(item, copy.wear)}
						/>
					</li>
				))}
			</Tiles>
		</div>
	);
}

/** Leaves the whole section out when there is nothing in it and no text for that. */
function Tiles(props: { title: string; empty?: string; children: readonly ReactNode[] }) {
	const { title, empty, children } = props;
	if (children.length === 0 && empty === undefined) return null;
	return (
		<section>
			<h3>{title}</h3>
			{children.length === 0 ? (
				<p className="muted">{empty}</p>
			) : (
				<ul className="item-grid">{children}</ul>
			)}
		</section>
	);
}
