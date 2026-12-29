import type { Case, Content } from '@cscremental/content';
import { dropChances, RARITIES, type GameState } from '@cscremental/sim';
import { useEffect, useRef } from 'react';
import { ItemPlate } from '../../art/items/ItemPlate.tsx';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import { formatChance, rarityChances } from './chances.ts';

/** Matches `cases.css`, where the chances sit beside the case. */
const WIDE = '(width >= 60rem)';

interface Props {
	state: GameState;
	content: Content;
	lootCase: Case;
}

/** Chances stay one tap away, so a phone can keep the case itself on screen. */
export function Odds({ state, content, lootCase }: Props) {
	const fold = useRef<HTMLDetailsElement>(null);
	useEffect(() => {
		const query = window.matchMedia(WIDE);
		const sync = () => {
			if (fold.current) fold.current.open = query.matches;
		};
		sync();
		query.addEventListener('change', sync);
		return () => query.removeEventListener('change', sync);
	}, []);

	const drops = dropChances(state, content, lootCase);
	const chances = rarityChances(drops, content);
	const shown = RARITIES.filter((rarity) => chances[rarity] > 0);
	return (
		<section className="panel case-odds">
			<details className="case-fold" ref={fold}>
				<summary>
					Drop chances
					<span className="muted case-odds-preview">
						{shown.map((rarity) => `${rarity} ${formatChance(chances[rarity])}`).join(' · ')}
					</span>
				</summary>
				<h2>Drop chances</h2>
				<table className="odds">
					<thead className="visually-hidden">
						<tr>
							<th scope="col">Rarity</th>
							<th scope="col">Chance</th>
						</tr>
					</thead>
					<tbody>
						{shown.map((rarity) => (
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
			</details>
		</section>
	);
}
