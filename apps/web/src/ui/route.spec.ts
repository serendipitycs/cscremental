import { describe, expect, it } from 'vitest';
import { parseRoute } from './route.ts';

describe('parseRoute', () => {
	it.each([
		['', '', undefined],
		['#', '', undefined],
		['#range', 'range', undefined],
		['#team/cups', 'team', 'cups'],
		['#team/', 'team', undefined],
	])('reads "%s"', (hash, page, tab) => {
		expect(parseRoute(hash)).toEqual({ page, tab });
	});
});
