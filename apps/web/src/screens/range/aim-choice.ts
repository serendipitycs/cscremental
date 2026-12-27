const KEY = 'cscremental/five-lanes';

/** Belongs to this device, like the settings, so it survives a reload and stays out of the save. */
export function prefersLanes(): boolean {
	try {
		return window.localStorage.getItem(KEY) !== null;
	} catch {
		return false;
	}
}

export function rememberLanes(lanes: boolean): void {
	try {
		if (lanes) window.localStorage.setItem(KEY, 'yes');
		else window.localStorage.removeItem(KEY);
	} catch {
		// Without storage the choice lasts until the page closes.
	}
}
