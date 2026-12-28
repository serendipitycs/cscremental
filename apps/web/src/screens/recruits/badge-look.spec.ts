import { loadContent } from '@cscremental/content/node';
import { expect, it } from 'vitest';
import { badgeLook } from './badge-look.ts';

it('gives every alias its own look, and always the same one', () => {
	const ids = [...loadContent().aliases.keys()];
	const looks = new Set(ids.map((id) => JSON.stringify(badgeLook(id))));
	expect(ids.length).toBeGreaterThan(0);
	expect(looks.size).toBe(ids.length);
	expect(badgeLook('alias-017')).toEqual(badgeLook('alias-017'));
});

it.each(['', 'alias-999', 'removed'])('has a look for the unusual id "%s"', (id) => {
	const { shape, field, trim } = badgeLook(id);
	expect([shape, field, trim]).not.toContain(undefined);
});
