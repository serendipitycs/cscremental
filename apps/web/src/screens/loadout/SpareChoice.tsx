import type { Rarity } from '@cscremental/content';
import { RARITIES, SPARES_PER_ITEM } from '@cscremental/sim';
import { useState } from 'react';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { stackKey } from './collection.ts';
import { refusalText } from './equip.ts';
import type { PartProps, Selection } from './LoadoutScreen.tsx';
import { SLOT_NAMES } from './names.ts';
import { wearText } from './wear.ts';

interface Props extends PartProps {
	/** Of the spare copies that pay. The new item is one step rarer. */
	readonly rarity: Rarity;
	readonly onSelect: (selection: Selection) => void;
}

export function SpareChoice({ state, content, dispatch, rarity, onSelect }: Props) {
	const [message, setMessage] = useState('');
	const next = RARITIES[RARITIES.indexOf(rarity) + 1];
	const items = [...content.items.values()].filter((item) => item.rarity === next);

	const choose = (itemId: string) => {
		const result = dispatch({ type: 'exchangeSpares', rarity, itemId });
		if (result.ok) onSelect({ kind: 'stack', key: stackKey(itemId, 1) });
		else setMessage(refusalText(result.reason));
	};

	return (
		<>
			<h2>Choose an item</h2>
			<p className="muted">
				Costs {SPARES_PER_ITEM} spare {rarity} copies. The new item gets their best wear,{' '}
				{wearText(state.permanent.spares[rarity].bestWear)}.
			</p>
			<p role="status" className="loadout-message">
				{message}
			</p>
			<ul className="loadout-choices">
				{items.map((item) => (
					<li key={item.id}>
						<button type="button" onClick={() => choose(item.id)}>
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
