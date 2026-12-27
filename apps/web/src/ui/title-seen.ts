const KEY = 'cscremental/title-seen';

/** Remembered per tab, so reloading goes straight back to the game. */
export function wasTitleSeen(): boolean {
	try {
		return window.sessionStorage.getItem(KEY) !== null;
	} catch {
		return false;
	}
}

export function rememberTitleSeen(): void {
	try {
		window.sessionStorage.setItem(KEY, 'yes');
	} catch {
		// Without storage the title simply shows again after a reload.
	}
}
