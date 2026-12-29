import type { Content } from '@cscremental/content';
import { coachIsWorking, type GameState } from '@cscremental/sim';
import type { ScreenProps } from '../../ui/screens.ts';
import { recruitCount } from './goal.ts';

export function CoachPanel({
	state,
	content,
	dispatch,
}: {
	state: GameState;
	content: Content;
	dispatch: ScreenProps['dispatch'];
}) {
	const { coachUnlocked, coachEnabled } = state.permanent;
	const working = coachIsWorking(state);
	return (
		<section className="panel" aria-labelledby="cups-coach-title">
			<header className="cups-heading">
				<h2 id="cups-coach-title">The Coach</h2>
				<p className={working ? 'tag' : 'muted number'}>
					{working
						? 'Working'
						: coachUnlocked
							? 'Off'
							: `${recruitCount(state)} of ${content.seats.size} signed`}
				</p>
			</header>
			<p className="muted">
				{coachUnlocked
					? "When he is on, he signs a new team if you don't choose anyone, buys upgrades, training, circuit sources and cases, and enters cups, at the prices you pay. You can still do any of it yourself, and opening the cases is up to you."
					: 'Joins for free when you first fill all five seats, and stays for good. He starts off. Turn him on if you want him to sign new teams, buy upgrades, training and circuit sources, and enter cups for you.'}
			</p>
			{coachUnlocked && (
				<label className="cups-coach-toggle">
					<input
						type="checkbox"
						checked={coachEnabled}
						onChange={(event) =>
							dispatch({ type: 'setCoachEnabled', enabled: event.target.checked })
						}
					/>
					Coach is on
				</label>
			)}
		</section>
	);
}
