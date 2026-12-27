import type { Rarity } from '@cscremental/content';
import './items.css';

/** One shape per rarity, so nobody has to tell the colors apart. */
export const RARITY_SHAPES: Readonly<Record<Rarity, string>> = {
	/** One chevron. */
	blue: 'M8 4.5 15 10.5V14L8 8 1 14V10.5z',
	/** Two chevrons. */
	purple: 'M8 1 15 7V10.3L8 4.3 1 10.3V7zM8 7.5 15 13.5V16L8 10.8 1 16V13.5z',
	/** A diamond. */
	pink: 'M8 .5 15.5 8 8 15.5.5 8z',
	/** Four diamonds. */
	red: 'M8 0 11.5 3.5 8 7 4.5 3.5zM8 9 11.5 12.5 8 16 4.5 12.5zM3.5 4.5 7 8 3.5 11.5 0 8zM12.5 4.5 16 8 12.5 11.5 9 8z',
	/** A crown. */
	gold: 'M.5 3 4.5 6.5 8 1l3.5 5.5L15.5 3 14 11H2zM2 12.5H14V15H2z',
};

/** The rarity's shape, as large as the text around it. Write the rarity's name beside it. */
export function RarityMark({ rarity }: { rarity: Rarity }) {
	return (
		<svg className={`rarity-mark rarity-${rarity}`} viewBox="0 0 16 16" aria-hidden="true">
			<path d={RARITY_SHAPES[rarity]} />
		</svg>
	);
}
