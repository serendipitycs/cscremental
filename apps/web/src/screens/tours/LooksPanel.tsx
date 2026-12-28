import { COSMETIC_KINDS } from '@cscremental/content';
import { lookInUse, ownedCosmetics } from '@cscremental/sim';
import { Choice } from '../../ui/Choice.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { COSMETIC_KIND_NAMES } from './tour-text.ts';
import type { TourProps } from './TourScreen.tsx';

type Props = Pick<TourProps, 'state' | 'content'> & Pick<ScreenProps, 'dispatch'>;

/** No id can be empty, so this can stand for the look that the game has without cosmetics. */
const DEFAULT = '';

/** One look for each kind, so players can use a whole set or mix several. */
export function LooksPanel({ state, content, dispatch }: Props) {
	const kinds = COSMETIC_KINDS.map((kind) => ({
		kind,
		owned: ownedCosmetics(state, content, kind),
	})).filter(({ owned }) => owned.length > 0);
	if (kinds.length === 0) return null;

	return (
		<section className="panel tours-wide" aria-labelledby="tours-looks-title">
			<div>
				<h2 id="tours-looks-title">Looks</h2>
				<p className="muted">
					Choose one of each kind. They only change how the game looks, and you keep them for good.
				</p>
			</div>
			<div className="tours-looks">
				{kinds.map(({ kind, owned }) => (
					<Choice
						key={kind}
						label={COSMETIC_KIND_NAMES[kind]}
						value={lookInUse(state, content, kind)?.id ?? DEFAULT}
						options={[
							{ value: DEFAULT, label: 'Default' },
							...owned.map(({ id, name }) => ({ value: id, label: name })),
						]}
						onChange={(id) =>
							dispatch({ type: 'chooseLook', kind, cosmeticId: id === DEFAULT ? null : id })
						}
					/>
				))}
			</div>
		</section>
	);
}
