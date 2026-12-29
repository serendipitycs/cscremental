import type { Content } from '@cscremental/content';
import type { GameState } from '@cscremental/sim';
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
	return (
		<section className="panel" aria-labelledby="cups-coach-title">
			<header className="cups-heading">
				<h2 id="cups-coach-title">The Coach</h2>
				<p className={coachUnlocked && coachEnabled ? 'tag' : 'muted number'}>
					{coachUnlocked
						? coachEnabled
							? 'On'
							: 'Off'
						: `${recruitCount(state)} of ${content.seats.size} signed`}
				</p>
			</header>
			<p className="muted">
				{coachUnlocked
					? 'He does nothing for now, whether he is on or off. You still sign, buy and enter cups yourself.'
					: 'Joins for free when you first fill all five seats, and stays for good. He starts off. The toggle only turns him on or off. For now he does nothing either way.'}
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
