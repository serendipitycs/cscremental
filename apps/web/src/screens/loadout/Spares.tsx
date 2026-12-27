import { RARITIES, SPARES_PER_ITEM } from '@cscremental/sim';
import { Meter } from '../../ui/Meter.tsx';
import type { PartProps, Selection } from './LoadoutScreen.tsx';
import { wearText } from './wear.ts';

interface Props extends Pick<PartProps, 'state'> {
	readonly onSelect: (selection: Selection) => void;
}

/** Copies that no seat can use any more, on their way to an item of the next rarity. */
export function Spares({ state, onSelect }: Props) {
	const { spares } = state.permanent;
	const owned = RARITIES.filter((rarity) => spares[rarity].count > 0);
	if (owned.length === 0) return null;
	return (
		<section className="panel">
			<h2>Spare copies</h2>
			<p className="muted">
				Copies no seat needs, even at 5 stars. Every {SPARES_PER_ITEM} give one item of the next
				rarity, with their best wear.
			</p>
			<ul className="loadout-spares">
				{owned.map((rarity) => {
					const { count, bestWear } = spares[rarity];
					const isLast = rarity === RARITIES.at(-1);
					return (
						<li key={rarity}>
							<Meter
								label={`${rarity} · best wear ${wearText(bestWear)}`}
								value={isLast ? 1 : count / SPARES_PER_ITEM}
								text={isLast ? String(count) : `${count} / ${SPARES_PER_ITEM}`}
								tone="team"
							/>
							{!isLast && count >= SPARES_PER_ITEM && (
								<button
									type="button"
									className="primary"
									onClick={() => onSelect({ kind: 'spares', rarity })}
								>
									Choose an item
								</button>
							)}
						</li>
					);
				})}
			</ul>
		</section>
	);
}
