import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { currentVersion, decodeSection } from './section.ts';
import { permanentSection } from './sections/permanent.ts';
import { runSection } from './sections/run.ts';

const DIRECTORY = join(import.meta.dirname, '..', 'fixtures');
const read = (file: string) => readFileSync(join(DIRECTORY, file), 'utf8');

/** What every stored version must become. Update these when a migration changes the shape. */
const expected = {
	run: {
		tick: 1234,
		money: num('1.2345678901234567e4321'),
		upgradeLevels: { 'placeholder-manual': 3 },
	},
	permanent: {
		rng: [1, 2, 3, 4],
		inventory: [
			{
				id: 1,
				itemId: 'placeholder-item-a',
				stars: 1,
				origin: { kind: 'case', caseId: 'placeholder-case' },
			},
			{
				id: 3,
				itemId: 'placeholder-item-b',
				stars: 5,
				origin: { kind: 'case', caseId: 'placeholder-case' },
			},
		],
		nextCopyId: 4,
		loadout: [3],
		treeNodes: ['placeholder-root'],
	},
};

describe.each([
	{ section: runSection, value: expected.run },
	{ section: permanentSection, value: expected.permanent },
])('$section.name fixtures', ({ section, value }) => {
	const files = readdirSync(DIRECTORY).filter((file) => file.startsWith(`${section.name}-v`));

	it('cover every version up to the current one', () => {
		const versions = Array.from({ length: currentVersion(section) }, (_, index) => index + 1);
		expect(files.sort()).toEqual(versions.map((version) => `${section.name}-v${version}.json`));
	});

	it.each(files)('%s still loads', (file) => {
		// The two sections have different value types, and this test only compares the result.
		const decode = decodeSection as (target: unknown, stored: unknown) => unknown;
		expect(decode(section, JSON.parse(read(file)))).toEqual(value);
	});

	it('match what the current version writes', () => {
		const latest = JSON.parse(read(`${section.name}-v${currentVersion(section)}.json`)) as {
			data: unknown;
		};
		expect((section.encode as (input: unknown) => unknown)(value)).toEqual(latest.data);
	});
});
