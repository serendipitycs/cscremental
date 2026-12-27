export type SaveErrorCode =
	/** The data can't be read. */
	| 'corrupt'
	/** A newer version of the game wrote the data. */
	| 'too-new';

export class SaveError extends Error {
	readonly code: SaveErrorCode;

	constructor(code: SaveErrorCode, message: string) {
		super(message);
		this.name = 'SaveError';
		this.code = code;
	}
}
