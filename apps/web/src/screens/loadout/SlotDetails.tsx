import { recruitName } from '@cscremental/content';
import { num, seatPower, seatRarity, wearBand, type OwnedCopy } from '@cscremental/sim';
import { useState } from 'react';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { StarRating } from '../../ui/ItemTile.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { slotChoices, stackKey, type Collection, type Place } from './collection.ts';
import { equipByHand, refusalText } from './equip.ts';
import { Glyph } from './Glyph.tsx';
import { ItemHeading } from './ItemHeading.tsx';
import type { PartProps, Selection } from './LoadoutScreen.tsx';
import { seatName, SLOT_NAMES } from './names.ts';
import { choicePower, cupsText, heldBack } from './strength.ts';
import { wearText } from './wear.ts';

interface Props extends PartProps {
	readonly place: Place;
	readonly collection: Collection;
	readonly onSelect: (selection: Selection) => void;
}

export function SlotDetails(props: Props) {
	const { state, content, dispatch, place, collection, onSelect } = props;
	const { seat, slot } = place;
	const { multiplier } = useFormat();
	const [message, setMessage] = useState({ place, text: '' });
	const say = (text: string) => setMessage({ place, text });

	const recruit = state.run.recruits[seat];
	const equipped = state.permanent.loadouts[seat][slot];
	const copy = equipped ? collection.worn.get(equipped.copyId) : undefined;
	const item = copy && content.items.get(copy.itemId);
	const held = item && heldBack(state, content, seat, copy);
	const powerOf = (other: OwnedCopy) => choicePower(state, content, seat, other);
	const choices = slotChoices(collection, place, powerOf);
	const isPinned = equipped?.pinned === true;

	const equip = (copyId: number) => {
		const result = equipByHand(dispatch, place, copyId);
		say(result.ok ? 'Equipped and pinned.' : refusalText(result.reason));
	};
	const setPinned = (pinned: boolean) => {
		const result = dispatch({ type: 'setSlotPinned', seat, slot, pinned });
		say(result.ok ? '' : refusalText(result.reason));
	};

	return (
		<>
			<header className="loadout-details-header">
				<h2>
					{seatName(content, seat)} · {SLOT_NAMES[slot]}
				</h2>
				{recruit?.favouriteSlot === slot && (
					<p className="muted">
						<Glyph name="favourite" /> {recruitName(content, recruit.aliasId, seat)}’s favourite
						slot, so the item here counts more.
					</p>
				)}
			</header>

			{copy && item ? (
				<>
					<ItemHeading item={item} stars={copy.stars}>
						<p className="number">
							{multiplier(num(seatPower(state, content, seat, slot)))}{' '}
							<span className="muted">
								{wearText(copy.wear)} {wearBand(copy.wear)}
							</span>
						</p>
					</ItemHeading>
					{held && (
						<p className="loadout-note">
							Works as {held.worksAs} until {held.until.name}
							{held.cups > 0 && `, ${cupsText(held.cups)}`}. Then it reaches{' '}
							{multiplier(num(held.powerThen))}.
						</p>
					)}
					{!seatRarity(state, seat) && (
						<p className="loadout-note">
							Counts once somebody plays here. At full strength, it gives{' '}
							{multiplier(num(powerOf(copy)))}.
						</p>
					)}
					<div className="row">
						<button type="button" aria-pressed={isPinned} onClick={() => setPinned(!isPinned)}>
							<Glyph name="pin" /> {isPinned ? 'Pinned' : 'Pin'}
						</button>
						<button
							type="button"
							onClick={() => onSelect({ kind: 'stack', key: stackKey(item.id, copy.stars) })}
						>
							See all copies
						</button>
					</div>
					<p className="muted">
						{isPinned
							? 'This item stays here in every run.'
							: 'This changes by itself when you get something better.'}
					</p>
				</>
			) : (
				<p className="muted">Nothing here yet.</p>
			)}
			<p role="status" className="loadout-message">
				{message.place === place && message.text}
			</p>

			<h3>Swap in</h3>
			{choices.length === 0 ? (
				<p className="muted">You have no other {SLOT_NAMES[slot].toLowerCase()} items.</p>
			) : (
				<ul className="loadout-choices">
					{choices.map(({ copy: choice, item: choiceItem, count, usedBy, isPinned: isTaken }) => (
						<li key={choice.id}>
							<button
								type="button"
								disabled={isTaken}
								onClick={({ detail }) => {
									// The list has moved by the second click of a double click.
									if (detail < 2) equip(choice.id);
								}}
							>
								<ItemPlate item={choiceItem} decorative />
								<span className="loadout-choice-text">
									<span>{choiceItem.name}</span>
									<StarRating stars={choice.stars} />
									<span className="muted">
										<span className={`rarity-name rarity-${choiceItem.rarity}`}>
											{choiceItem.rarity}
										</span>{' '}
										{wearText(choice.wear)}
										{usedBy &&
											` · ${isTaken ? 'pinned by' : 'swap with'} ${seatName(content, usedBy)}`}
										{count > 1 && ` · ${count} copies`}
									</span>
								</span>
								<span className="number">{multiplier(num(powerOf(choice)))}</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</>
	);
}
