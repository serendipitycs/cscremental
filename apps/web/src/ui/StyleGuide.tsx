import { num } from '@cscremental/sim';
import { InfoTip } from './InfoTip.tsx';
import { ItemTile } from './ItemTile.tsx';
import { Meter } from './Meter.tsx';
import { PriceButton } from './PriceButton.tsx';
import { useFormat } from './use-format.ts';

const RARITIES = ['blue', 'purple', 'pink', 'red', 'gold'] as const;
const STARS = [1, 2, 3, 4, 5] as const;
const AMOUNTS = ['7.5', '1234', '4.56e6', '7.89e9', '9.99e14', '4.56e78', '1e1230000'];
const doNothing = () => {};

/** Shows every shared part in one place. Only development builds include it, at `#style`. */
export function StyleGuide() {
	const { amount, multiplier } = useFormat();
	return (
		<>
			<section className="panel">
				<h2>Rarities and stars</h2>
				<ul className="item-grid">
					{RARITIES.map((rarity, index) => (
						<li key={rarity}>
							<ItemTile
								name={`Sample ${rarity} item`}
								rarity={rarity}
								stars={STARS[index]!}
								count={5 - index}
								note="0.0731"
							/>
						</li>
					))}
				</ul>
			</section>
			<div className="columns">
				<section className="panel">
					<h2>Numbers</h2>
					<p className="amount">{amount(num('1.23e12'))}</p>
					<p className="number">{AMOUNTS.map((value) => amount(num(value))).join('  ·  ')}</p>
					<p>
						<span className="tag">{multiplier(num('1.25'))}</span>{' '}
						<span className="tag">about 7 circuits further</span>
					</p>
				</section>
				<section className="panel">
					<h2>Buttons</h2>
					<div className="row">
						<button type="button" className="primary">
							Main action
						</button>
						<button type="button">Action</button>
						<button type="button" className="danger">
							Erase
						</button>
						<button type="button" disabled>
							Unavailable
						</button>
					</div>
					<div className="row">
						<PriceButton
							action="Buy sample"
							price="1.23K"
							note="ready"
							disabled={false}
							onClick={doNothing}
						/>
						<PriceButton
							action="Buy sample"
							price="4.56M"
							note="ready in 40s"
							disabled
							onClick={doNothing}
						/>
					</div>
				</section>
				<section className="panel">
					<h2>Progress</h2>
					<Meter label="Focus" value={0.7} text="+35%" />
					<Meter label="Cup" value={0.4} text="1m 20s left" tone="team" />
				</section>
				<section className="panel">
					<h2>Tips</h2>
					<p>
						Hover, focus or tap the icon.{' '}
						<InfoTip label="About this tip">A longer explanation sits in the tip.</InfoTip>
					</p>
				</section>
				<section className="panel">
					<h2>Messages</h2>
					<p>
						Normal text with a <a href="#style">link</a>.
					</p>
					<p className="muted">Quiet text for details.</p>
					<p className="error">Something went wrong, and what to do about it.</p>
				</section>
			</div>
		</>
	);
}
