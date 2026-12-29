import {
	num,
	openSlots,
	rankOf,
	seatPower,
	seatRarity,
	SEATS,
	slotPower,
	SLOTS,
	type OwnedCopy,
	type SeatId,
} from '@cscremental/sim';
import { recruitName } from '@cscremental/content';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import { StarRating } from '../../ui/ItemTile.tsx';
import { useFormat } from '../../ui/use-format.ts';
import type { Collection, Place } from './collection.ts';
import { Glyph } from './Glyph.tsx';
import type { PartProps } from './LoadoutScreen.tsx';
import { seatName, SLOT_NAMES } from './names.ts';
import { heldBack } from './strength.ts';

interface Props extends PartProps {
	readonly collection: Collection;
	readonly selected: Place | null;
	readonly onSelect: (place: Place) => void;
	readonly onEquipBest: (seat: SeatId) => void;
}

/** All five loadouts at once, so no seat has to be opened to see what it uses. */
export function Board(props: Props) {
	const { state, content, onEquipBest } = props;
	const { multiplier } = useFormat();
	const slots = openSlots(state, content);
	const closed = SLOTS.filter((slot) => !slots.includes(slot));
	return (
		<>
			<div className="loadout-board" data-slots={slots.length}>
				<div className="loadout-columns">
					{slots.map((slot) => (
						<p key={slot}>
							<span className="label">{SLOT_NAMES[slot]}</span>
							<span className="number">{multiplier(num(slotPower(state, content, slot)))}</span>
						</p>
					))}
				</div>
				{SEATS.map((seat) => (
					<section key={seat} className="loadout-seat" aria-label={seatName(content, seat)}>
						<header>
							<SeatTitle {...props} seat={seat} />
							<button
								type="button"
								aria-label={`Equip best for ${seatName(content, seat)}`}
								onClick={() => onEquipBest(seat)}
							>
								Best
							</button>
						</header>
						{slots.map((slot) => (
							<SlotButton key={slot} {...props} seat={seat} slot={slot} />
						))}
					</section>
				))}
			</div>
			{closed.length > 0 && (
				<p className="muted">
					The ascension tree opens {closed.length === 1 ? 'one more slot' : 'more slots'}:{' '}
					{closed.map((slot) => SLOT_NAMES[slot]).join(', ')}.
				</p>
			)}
		</>
	);
}

function SeatTitle({ state, content, seat }: PartProps & { seat: SeatId }) {
	const recruit = state.run.recruits[seat];
	const { player } = state.run;
	const limit = seatRarity(state, seat);
	return (
		<div className="loadout-seat-title">
			<h3>
				{seatName(content, seat)}
				{player.isIn && player.seat === seat && <span className="tag">You</span>}
			</h3>
			{recruit && limit ? (
				<p className="muted">
					{recruitName(content, recruit.aliasId, seat)}{' '}
					<span className="loadout-rank">
						{rankOf(recruit.caliber).name} <RarityMark rarity={limit} />
						<span className="visually-hidden">, uses items up to {limit}</span>
					</span>
				</p>
			) : (
				<p className="muted">No recruit yet</p>
			)}
		</div>
	);
}

function SlotButton(props: Props & Place) {
	const { state, collection, seat, slot, selected, onSelect } = props;
	const equipped = state.permanent.loadouts[seat][slot];
	const copy = equipped ? collection.worn.get(equipped.copyId) : undefined;
	const favourite = state.run.recruits[seat]?.favouriteSlot === slot;
	return (
		<button
			type="button"
			className="loadout-slot"
			aria-pressed={selected?.seat === seat && selected.slot === slot}
			onClick={() => onSelect({ seat, slot })}
		>
			<span className="visually-hidden">{SLOT_NAMES[slot]}: </span>
			{copy ? (
				<SlotItem {...props} copy={copy} />
			) : (
				<>
					<span className="loadout-empty">
						<Glyph name="empty" />
					</span>
					<span className="muted">Empty</span>
				</>
			)}
			<span className="loadout-signs">
				{favourite && (
					<>
						<Glyph name="favourite" />
						<span className="visually-hidden">, favourite slot</span>
					</>
				)}
				{equipped?.pinned && (
					<>
						<Glyph name="pin" />
						<span className="visually-hidden">, pinned</span>
					</>
				)}
			</span>
		</button>
	);
}

function SlotItem({ state, content, seat, slot, copy }: PartProps & Place & { copy: OwnedCopy }) {
	const { multiplier } = useFormat();
	const item = content.items.get(copy.itemId);
	if (!item) return <span className="muted">Unknown item</span>;
	const held = heldBack(state, content, seat, copy);
	return (
		<>
			<ItemPlate item={item} />
			<span className="loadout-stars">
				<StarRating stars={copy.stars} />
			</span>
			<span className="number loadout-power">
				{held && (
					<>
						<span className="visually-hidden">works as {held.worksAs} for now, </span>
						<RarityMark rarity={held.worksAs} />
					</>
				)}
				{multiplier(num(seatPower(state, content, seat, slot)))}
			</span>
		</>
	);
}
