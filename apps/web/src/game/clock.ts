import { TICKS_PER_SECOND } from '@cscremental/sim';
import type { GameSession } from './session.ts';

const AUTOSAVE_MILLISECONDS = 10_000;

/**
 * Runs the session in real time and saves it regularly and when the page is hidden or closed.
 * `passTime` receives the elapsed time instead of the session, so test controls can speed it up.
 */
export function startClock(
	session: GameSession,
	passTime = (milliseconds: number) => session.passTime(milliseconds),
): () => void {
	let previous = performance.now();
	const ticking = setInterval(() => {
		const now = performance.now();
		session.takeRealTime(now - previous, passTime);
		previous = now;
	}, 1000 / TICKS_PER_SECOND);

	const save = () => void session.save();
	const saveWhenHidden = () => {
		if (document.visibilityState === 'hidden') save();
	};
	const saving = setInterval(save, AUTOSAVE_MILLISECONDS);
	document.addEventListener('visibilitychange', saveWhenHidden);
	window.addEventListener('pagehide', save);
	// Fires when another tab writes a save. Trying to save then stops this session.
	window.addEventListener('storage', save);

	return () => {
		clearInterval(ticking);
		clearInterval(saving);
		document.removeEventListener('visibilitychange', saveWhenHidden);
		window.removeEventListener('pagehide', save);
		window.removeEventListener('storage', save);
	};
}
