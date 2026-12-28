import type { Season } from '@cscremental/content';
import { countOf, seasonProgress, tiersReached } from '@cscremental/sim';
import { ItemIcon } from '../../art/items/ItemIcon.tsx';
import { ItemTile } from '../../ui/ItemTile.tsx';
import { collectedItems } from './season.ts';
import { caseText } from './tour-text.ts';
import type { TourProps } from './TourScreen.tsx';

/** The final result of the last season, and the items that stay from it. */
export function LastSeasonPanel(props: TourProps & { readonly season: Season }) {
	const { state, content, tours, season } = props;
	const { marks, finishedWeeklies } = seasonProgress(tours, season.id);
	const items = collectedItems(state.permanent.inventory, content, season.id);
	const all = [...content.items.values()].filter(({ seasonId }) => seasonId === season.id).length;
	const unopened = countOf(state.permanent.unopenedCases, season.caseId);

	return (
		<section className="panel tours-result tours-wide" aria-labelledby="tours-result-title">
			<div>
				<p className="label">Your final result</p>
				<h2 id="tours-result-title">{season.name}</h2>
			</div>
			<dl>
				<div>
					<dt className="label">Tiers</dt>
					<dd className="number">
						{tiersReached(season, marks)} of {season.track.length}
					</dd>
				</div>
				<div>
					<dt className="label">Marks</dt>
					<dd className="number">{marks}</dd>
				</div>
				<div>
					<dt className="label">Weekly contracts</dt>
					<dd className="number">
						{finishedWeeklies.length} of {season.weeklies.length}
					</dd>
				</div>
				<div>
					<dt className="label">Items</dt>
					<dd className="number">
						{items.length} of {all}
					</dd>
				</div>
			</dl>
			{unopened > 0 && (
				<p>
					You can still open what you have left:{' '}
					<a href="#cases">{caseText(content, season.caseId, unopened)}</a>
				</p>
			)}
			{items.length > 0 && (
				<ul className="item-grid">
					{items.map(({ item, count, stars }) => (
						<li key={item.id}>
							<ItemTile
								name={item.name}
								rarity={item.rarity}
								stars={stars}
								count={count}
								art={<ItemIcon itemId={item.id} />}
							/>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
