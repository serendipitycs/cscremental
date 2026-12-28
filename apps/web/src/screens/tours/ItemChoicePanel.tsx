import type { Item } from '@cscremental/content';
import type { ItemChoice } from '@cscremental/sim';
import { useId, useState } from 'react';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { SLOT_NAMES } from '../loadout/names.ts';
import { sideEffectText } from '../loadout/side-effect.ts';
import type { TourProps } from './TourScreen.tsx';

interface Props extends TourProps, Pick<ScreenProps, 'dispatch'> {
	readonly leaveTo: (change: () => void) => void;
}

/** Every item of choice that waits, one after the other. They stay when the season ends. */
export function ItemChoicePanel(props: Props) {
	const { itemChoices } = props.tours;
	const [choice] = itemChoices;
	if (!choice) return null;
	// The key starts the next choice without the last selection.
	return <Choose key={itemChoices.length} choice={choice} {...props} />;
}

/** Takes two steps, because a choice can't be undone and there are only a few in a season. */
function Choose({
	state,
	content,
	tours,
	dispatch,
	leaveTo,
	choice,
}: Props & { choice: ItemChoice }) {
	const { seasonId, rarity } = choice;
	const items = [...content.items.values()].filter(
		(item) => item.seasonId === seasonId && item.rarity === rarity,
	);
	const [pickedId, setPickedId] = useState(items.length === 1 ? items[0]!.id : null);
	const [refused, setRefused] = useState(false);
	const name = useId();
	const picked = items.find(({ id }) => id === pickedId);
	const later = tours.itemChoices.length - 1;

	const take = (item: Item) =>
		leaveTo(() => setRefused(!dispatch({ type: 'chooseTourItem', itemId: item.id }).ok));

	return (
		<section className="panel tours-choice tours-wide" aria-labelledby="tours-choice-title">
			<div>
				<h2 id="tours-choice-title">Choose an item</h2>
				<p className="muted">
					A reward of the {content.seasons.get(seasonId)?.name ?? 'last'} Tour. It comes with 1 star
					and random wear, and you can take your time.
					{later > 0 && ` After it, ${later === 1 ? '1 more waits' : `${later} more wait`}.`}
				</p>
			</div>
			<fieldset>
				<legend className="visually-hidden">Items</legend>
				{items.map((item) => (
					<label key={item.id} className="tours-option">
						<input
							type="radio"
							name={name}
							checked={item.id === pickedId}
							onChange={() => setPickedId(item.id)}
						/>
						<span className="tours-option-body">
							<ItemPlate item={item} decorative />
							<span className="tours-option-text">
								<strong>{item.name}</strong>
								<span className="muted">
									<span className={`rarity-name rarity-${rarity}`}>{rarity}</span>{' '}
									{SLOT_NAMES[item.slot]} · {ownedText(item.id)}
								</span>
								{item.sideEffect && (
									<span className="muted">{sideEffectText(item.sideEffect)}</span>
								)}
							</span>
						</span>
					</label>
				))}
			</fieldset>
			<button
				type="button"
				className="primary"
				disabled={!picked}
				onClick={() => picked && take(picked)}
			>
				{picked ? `Take ${picked.name}` : 'Select an item first'}
			</button>
			{refused && (
				<p className="error" role="alert">
					That didn’t work, and your choice is still there.
				</p>
			)}
		</section>
	);

	function ownedText(itemId: string): string {
		const owned = state.permanent.inventory.filter((copy) => copy.itemId === itemId).length;
		return owned === 0 ? 'you have none' : `you have ${owned}`;
	}
}
