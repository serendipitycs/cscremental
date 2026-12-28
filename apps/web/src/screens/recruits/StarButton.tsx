import { recruitName } from '@cscremental/content';
import type { SeatId } from '@cscremental/sim';
import type { PartProps } from './recruit-view.ts';

interface Props extends PartProps {
	readonly aliasId: string;
	readonly seat: SeatId;
}

/** Marks the one alias that a seat offers in every run. Starring another one replaces it. */
export function StarButton({ aliasId, seat, state, content, dispatch }: Props) {
	const isStarred = state.permanent.starredAliases[seat] === aliasId;
	return (
		<button
			type="button"
			className="recruit-star"
			aria-pressed={isStarred}
			aria-label={`Star ${recruitName(content, aliasId, seat)}`}
			onClick={() => dispatch({ type: 'starAlias', seat, aliasId: isStarred ? null : aliasId })}
		>
			<svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
				<path d="m12 3.5 2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z" />
			</svg>
		</button>
	);
}
