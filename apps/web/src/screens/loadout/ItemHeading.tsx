import type { Item } from '@cscremental/content';
import type { Stars } from '@cscremental/sim';
import type { ReactNode } from 'react';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { StarRating } from '../../ui/ItemTile.tsx';
import { SLOT_NAMES } from './names.ts';
import { sideEffectText } from './side-effect.ts';

/** The item at the top of the details, with a line or two of the caller's own. */
export function ItemHeading(props: { item: Item; stars: Stars; children?: ReactNode }) {
	const { item, stars, children } = props;
	return (
		<div className={`loadout-item rarity-${item.rarity}`}>
			<ItemPlate item={item} decorative />
			<div>
				<h3>{item.name}</h3>
				<StarRating stars={stars} />
				<p>
					<span className="rarity-name">{item.rarity}</span>{' '}
					<span className="muted">{SLOT_NAMES[item.slot]}</span>
				</p>
				{children}
				{item.sideEffect && <p className="muted">{sideEffectText(item.sideEffect)}</p>}
			</div>
		</div>
	);
}
