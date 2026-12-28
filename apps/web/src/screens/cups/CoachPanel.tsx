import type { Content } from '@cscremental/content';
import type { GameState } from '@cscremental/sim';
import { recruitCount } from './goal.ts';

export function CoachPanel({ state, content }: { state: GameState; content: Content }) {
	const { coachUnlocked } = state.permanent;
	return (
		<section className="panel" aria-labelledby="cups-coach-title">
			<header className="cups-heading">
				<h2 id="cups-coach-title">The Coach</h2>
				<p className={coachUnlocked ? 'tag' : 'muted number'}>
					{coachUnlocked ? 'Working' : `${recruitCount(state)} of ${content.seats.size} signed`}
				</p>
			</header>
			<p className="muted">
				{coachUnlocked
					? "Signs a new team if you don't choose anyone, buys upgrades, training, circuit sources and cases, and enters cups, at the prices you pay. You can still do any of it yourself, and opening the cases is up to you."
					: 'Joins for free when you first fill all five seats, and stays for good. Then he signs new teams, buys upgrades, training and circuit sources, and enters cups for you.'}
			</p>
		</section>
	);
}
