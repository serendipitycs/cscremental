import type { Item, Rarity } from '@cscremental/content';
import { spareItems, SPARES_PER_ITEM } from '@cscremental/sim';
import { useState } from 'react';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { stackKey } from './collection.ts';
import { refusalText } from './equip.ts';
import { spareProgress } from './exchange.ts';
import type { PartProps, Selection } from './LoadoutScreen.tsx';
import { SLOT_NAMES } from './names.ts';
import { wearText } from './wear.ts';

interface Props extends PartProps {
	/** Of the spare copies that pay. The new item is one step rarer. */
	readonly rarity: Rarity;
	readonly onSelect: (selection: Selection) => void;
}

/** Stays open while more items are ready, because dozens can be after a long time away. */
export function SpareChoice({ state, content, dispatch, rarity, onSelect }: Props) {
	const [message, setMessage] = useState('');
	const { count, bestWear } = state.permanent.spares[rarity];
	const { ready } = spareProgress(count);
	const items = spareItems(content, rarity).flatMap((id) => content.items.get(id) ?? []);

	const choose = (item: Item) => {
		const result = dispatch({ type: 'exchangeSpares', rarity, itemId: item.id });
		if (!result.ok) setMessage(refusalText(result.reason));
		else if (spareProgress(result.state.permanent.spares[rarity].count).ready > 0) {
			setMessage(`You got ${item.name}, wear ${wearText(bestWear)}.`);
		} else onSelect({ kind: 'stack', key: stackKey(item.id, 1) });
	};

	return (
		<>
			<h2>{ready > 1 ? `Choose ${ready} items` : 'Choose an item'}</h2>
			<p className="muted">
				Each costs {SPARES_PER_ITEM} spare {rarity} copies.{' '}
				{ready > 0
					? `The next one gets their best wear, ${wearText(bestWear)}.`
					: 'You don’t have enough right now.'}
			</p>
			<p role="status" className="loadout-message">
				{message}
			</p>
			<ul className="loadout-choices">
				{items.map((item) => (
					<li key={item.id}>
						<button type="button" disabled={ready === 0} onClick={() => choose(item)}>
							<ItemPlate item={item} decorative />
							<span className="loadout-choice-text">
								<span>{item.name}</span>
								<span className="muted">
									<span className={`rarity-name rarity-${item.rarity}`}>{item.rarity}</span>{' '}
									{SLOT_NAMES[item.slot]}
								</span>
							</span>
						</button>
					</li>
				))}
			</ul>
		</>
	);
}
