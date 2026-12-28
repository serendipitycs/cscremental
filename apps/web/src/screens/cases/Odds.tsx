import type { Case, Content } from '@cscremental/content';
import { dropChances, RARITIES, type GameState } from '@cscremental/sim';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import { formatChance, rarityChances } from './chances.ts';

interface Props {
	state: GameState;
	content: Content;
	lootCase: Case;
}

/** Always visible, so nobody opens a case without knowing the chances. */
export function Odds({ state, content, lootCase }: Props) {
	const drops = dropChances(state, content, lootCase);
	const chances = rarityChances(drops, content);
	return (
		<section className="panel">
			<h2>Drop chances</h2>
			<table className="odds">
				<thead className="visually-hidden">
					<tr>
						<th scope="col">Rarity</th>
						<th scope="col">Chance</th>
					</tr>
				</thead>
				<tbody>
					{RARITIES.filter((rarity) => chances[rarity] > 0).map((rarity) => (
						<tr key={rarity} className={`rarity-${rarity}`}>
							<th scope="row">
								<RarityMark rarity={rarity} /> <span className="rarity-name">{rarity}</span>
							</th>
							<td className="number">{formatChance(chances[rarity])}</td>
						</tr>
					))}
				</tbody>
			</table>
			<p className="muted">Every copy also gets its own wear, and any value is equally likely.</p>
			<details>
				<summary>All {drops.length} items in this case</summary>
				<ul className="case-contents">
					{drops.map(({ itemId, chance }) => {
						const item = content.items.get(itemId);
						return (
							item && (
								<li key={itemId}>
									<ItemPlate item={item} decorative />
									<div>
										<h3>{item.name}</h3>
										<p className={`rarity-${item.rarity}`}>
											<span className="rarity-name">{item.rarity}</span>{' '}
											<span className="muted">{item.slot}</span>
										</p>
									</div>
									<span className="number">{formatChance(chance)}</span>
								</li>
							)
						);
					})}
				</ul>
			</details>
		</section>
	);
}
