import { WEAR_BANDS, wearBand } from '@cscremental/sim';
import { formatWear, WEAR_DIGITS, wearRange } from './wear.ts';

interface Props {
	wear: number;
	/** Decimals to show. The marked range narrows with each one. */
	digits?: number;
}

export function WearGauge({ wear, digits = WEAR_DIGITS }: Props) {
	const { from, to } = wearRange(wear, digits);
	const known = digits === WEAR_DIGITS;
	const text = formatWear(wear)
		.slice(0, 2 + digits)
		.padEnd(2 + WEAR_DIGITS, '–');
	return (
		<div className="wear">
			<span className="label">Wear</span>
			<strong className={known ? 'wear-band' : 'wear-band wear-unknown'}>{wearBand(wear)}</strong>
			<span className="number wear-number">{text}</span>
			<div className="wear-track" aria-hidden="true">
				{WEAR_BANDS.map(({ name, limit }, index) => (
					<span key={name} style={{ flexGrow: limit - (WEAR_BANDS[index - 1]?.limit ?? 0) }} />
				))}
				<i
					className={known ? 'wear-window wear-window-known' : 'wear-window'}
					style={{ left: `${from * 100}%`, width: `${(to - from) * 100}%` }}
				/>
			</div>
			<small className="muted">Factory New</small>
			<small className="muted">Battle-Scarred</small>
		</div>
	);
}
