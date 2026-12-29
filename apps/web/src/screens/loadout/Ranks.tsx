import {
	cupsUntilRank,
	openSlots,
	RANKS,
	RARITIES,
	seatRarity,
	SEATS,
	type Rank,
	type SeatId,
} from '@cscremental/sim';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import type { Collection } from './collection.ts';
import type { PartProps } from './LoadoutScreen.tsx';
import { cupsText } from './strength.ts';

/** What each rank makes usable, and what is waiting for it. */
export function Ranks({ state, content, collection }: PartProps & { collection: Collection }) {
	const signed = SEATS.filter((seat) => state.run.recruits[seat]);
	const usable = (seat: SeatId, rank: Rank) => {
		const limit = seatRarity(state, seat);
		return limit !== null && RARITIES.indexOf(limit) >= RARITIES.indexOf(rank.rarity);
	};

	const progress = (rank: Rank): string => {
		const missing = signed.filter((seat) => !usable(seat, rank));
		if (signed.length === 0) return '';
		if (missing.length === 0) return 'Reached';
		if (missing.length < signed.length) {
			return `${signed.length - missing.length} of ${signed.length} reached it`;
		}
		const cups = Math.min(...missing.map((seat) => cupsUntilRank(state, content, seat, rank.id)));
		return cups > 0 ? cupsText(cups) : 'Not yet';
	};
	const slots = openSlots(state, content);
	const waiting = (rank: Rank) =>
		[...collection.worn.values()].filter((copy) => {
			const place = collection.places.get(copy.id);
			return (
				place !== undefined &&
				slots.includes(place.slot) &&
				state.run.recruits[place.seat] !== null &&
				content.items.get(copy.itemId)?.rarity === rank.rarity &&
				!usable(place.seat, rank)
			);
		}).length;

	return (
		<section className="panel">
			<h2>Ranks</h2>
			<p className="muted">
				Winning cups raises a recruit’s rank. Until then, a rarer item works like the best they can
				use.
			</p>
			<ul className="loadout-ranks">
				{RANKS.map((rank) => {
					const items = waiting(rank);
					return (
						<li key={rank.id} className={`rarity-${rank.rarity}`}>
							<RarityMark rarity={rank.rarity} />
							<span className="loadout-rank-name">
								{rank.name} <span className="rarity-name">{rank.rarity}</span>
							</span>
							<span className="muted loadout-rank-progress">
								{progress(rank)}
								{items > 0 && ` · ${items === 1 ? '1 item waits' : `${items} items wait`}`}
							</span>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
