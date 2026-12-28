import type { Season } from '@cscremental/content';

/**
 * The place of the Tour cup.
 *
 * Missing: its price, its time left and the button to enter it. A cup that still runs when its season
 * ends must show between seasons too.
 */
export function TourCupPanel({ season }: { readonly season: Season | null }) {
	if (!season) return null;
	return (
		<section className="panel" aria-labelledby="tours-cup-title">
			<h2 id="tours-cup-title">Tour cup</h2>
			<p className="muted">
				A cup of its own for this Tour. It runs beside your normal cups, takes 3 minutes and can’t
				be lost.
			</p>
		</section>
	);
}
