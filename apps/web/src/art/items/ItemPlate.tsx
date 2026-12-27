import type { Item } from '@cscremental/content';
import { ItemIcon } from './ItemIcon.tsx';
import { RarityMark } from './RarityMark.tsx';

interface Props {
	item: Pick<Item, 'id' | 'name' | 'rarity'>;
	/** Set this when the name and rarity are written beside it, so screen readers don't repeat them. */
	decorative?: boolean;
}

/** A square with the item's picture, rarity color and rarity mark, for places without room for text. */
export function ItemPlate({ item, decorative = false }: Props) {
	const label = decorative
		? { 'aria-hidden': true }
		: { role: 'img', 'aria-label': `${item.name}, ${item.rarity}` };
	return (
		<span className={`item-plate rarity-${item.rarity}`} {...label}>
			<ItemIcon itemId={item.id} />
			<RarityMark rarity={item.rarity} />
		</span>
	);
}
