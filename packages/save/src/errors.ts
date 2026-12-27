export type SaveErrorCode =
	/** The data can't be read. */
	| 'corrupt'
	/** A newer version of the game wrote the data. */
	| 'too-new'
	/** Something else, such as another tab, changed the stored save. */
	| 'conflict'
	/** The save would be upgraded or replaced, but there is no room to keep a backup of it first. */
	| 'no-backup';

export class SaveError extends Error {
	readonly code: SaveErrorCode;

	constructor(code: SaveErrorCode, message: string) {
		super(message);
		this.name = 'SaveError';
		this.code = code;
	}
}
