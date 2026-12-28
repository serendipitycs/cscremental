import { formatWait } from '@cscremental/format';
import { TICKS_PER_SECOND, ticksUntilCoachSigns, type GameState } from '@cscremental/sim';
import { useEffect } from 'react';
import type { GameSession } from '../../game/session.ts';
import './recruits.css';

/**
 * Scrolls, taps and keys aren't commands, so the session has to hear them itself. Capture so that a
 * scroll inside a page counts, and so that the wait restarts even if a control stops the event.
 */
export function usePlayerActivity(session: GameSession): void {
	useEffect(() => {
		const note = () => session.noteActivity();
		const onKey = (event: KeyboardEvent) => {
			if (event.repeat) return;
			note();
		};
		const options = { capture: true, passive: true } as const;
		window.addEventListener('scroll', note, options);
		window.addEventListener('pointerdown', note, options);
		window.addEventListener('keydown', onKey, true);
		return () => {
			window.removeEventListener('scroll', note, options);
			window.removeEventListener('pointerdown', note, options);
			window.removeEventListener('keydown', onKey, true);
		};
	}, [session]);
}

/** The countdown and a way to the offers, on every page except Recruits, which already shows both. */
export function CoachWaitBanner({ state }: { state: GameState }) {
	const ticksLeft = ticksUntilCoachSigns(state);
	if (ticksLeft === null) return null;
	return (
		<div className="recruit-coach-wait" role="status">
			<p>
				The Coach signs his picks in{' '}
				<span className="amount" role="timer">
					{formatWait(ticksLeft / TICKS_PER_SECOND)}
				</span>
				. Scroll, tap or press a key to restart the wait.
			</p>
			<a className="primary" href="#team/recruits">
				See the offers
			</a>
		</div>
	);
}
