import { useSyncExternalStore } from 'react';

export interface Route {
	/** A place or page id, or an empty string for the start page. */
	readonly page: string;
	/** The screen within a place, when the address names one. */
	readonly tab: string | undefined;
}

/** Reads an address such as `#team/cups`. The hash works under any path and needs no server. */
export function parseRoute(hash: string): Route {
	const [page = '', tab] = hash.replace(/^#/, '').split('/');
	return { page, tab: tab || undefined };
}

const subscribe = (listener: () => void) => {
	window.addEventListener('hashchange', listener);
	return () => window.removeEventListener('hashchange', listener);
};

export function useRoute(): Route {
	return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}
