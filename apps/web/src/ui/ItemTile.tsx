import type { Rarity } from '@cscremental/content';
import type { Stars } from '@cscremental/sim';
import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';

interface Props {
	name: string;
	rarity: Rarity;
	stars: Stars;
	count?: number;
	/** The item's picture. A plain block stands in for it when there is none. */
	art?: ReactNode;
	/** An extra line, such as the wear. */
	note?: ReactNode;
}

/** One item in its rarity color. The rarity is also written out, so color is never the only sign. */
export function ItemTile({ name, rarity, stars, count = 1, art, note }: Props) {
	return (
		<article className={`item-tile rarity-${rarity}`}>
			<div className="item-art">{art ?? <Icon name="item" />}</div>
			{count > 1 && <span className="item-count number">×{count}</span>}
			<div className="item-text">
				<StarRating stars={stars} />
				<h3>{name}</h3>
				<p>
					<span className="rarity-name">{rarity}</span>
					{note !== undefined && <span className="muted"> {note}</span>}
				</p>
			</div>
		</article>
	);
}

export function StarRating({ stars }: { stars: Stars }) {
	return (
		<span className="stars" role="img" aria-label={stars === 1 ? '1 star' : `${stars} stars`}>
			{[1, 2, 3, 4, 5].map((star) => (
				<svg key={star} viewBox="0 0 10 10" className={star <= stars ? 'filled' : undefined}>
					<path d="M5 .3 6.4 3.5 9.8 3.8 7.2 6.1 8 9.5 5 7.7 2 9.5l.8-3.4L.2 3.8l3.4-.3z" />
				</svg>
			))}
		</span>
	);
}
