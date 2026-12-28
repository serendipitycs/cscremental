import { useSyncExternalStore } from 'react';
import { useSettings } from '../../ui/settings.ts';

const QUERY = '(prefers-reduced-motion: reduce)';

const subscribe = (listener: () => void) => {
	const query = window.matchMedia(QUERY);
	query.addEventListener('change', listener);
	return () => query.removeEventListener('change', listener);
};

/** True if either the game's setting or the device asks for less motion. */
export function useReducedMotion(): boolean {
	const deviceAsks = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
	return useSettings().motion === 'reduced' || deviceAsks;
}
