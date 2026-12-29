import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { num, seedRng } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { currentVersion, decodeSection } from './section.ts';
import { permanentSection } from './sections/permanent.ts';
import { runSection } from './sections/run.ts';

const DIRECTORY = join(import.meta.dirname, '..', 'fixtures');
const read = (file: string) => readFileSync(join(DIRECTORY, file), 'utf8');

const dataOf = (file: string) => (JSON.parse(read(file)) as { data: object }).data;

const emptySeats = { entry: null, support: null, rifler: null, sniper: null, leader: null };
const emptyLoadout = { sidearm: null, primary: null, gloves: null, blade: null, emblem: null };
const noSpares = { count: 0, bestWear: 1, laterWears: [] };

/** What the upgrades to run 3 and permanent 4 add. */
const newRunFields = {
	tourCup: null,
	tourCupsWon: 0,
	squad: null,
	maps: { pairs: [], chosen: null },
	rival: null,
	graduateSeat: null,
};
const newPermanentFields = {
	tours: null,
	squadJob: null,
	mapPoints: {},
	mapChoice: 'coach',
	rivalWins: {},
	rivalSlot: null,
	academy: { prospect: null, offers: [], graduates: 0, lastGraduates: [] },
	invitationals: { medals: {}, attempts: 0, loadouts: {} },
};

/** What each stored version must become, oldest first. Update these when a migration is added. */
const expected = {
	run: [
		{
			tick: 1234,
			money: num('1.2345678901234567e4321'),
			upgradeLevels: { 'placeholder-manual': 3 },
			sourceLevels: {},
			startCircuit: 1,
			circuit: 1,
			circuitStartTick: 0,
			cupsWon: 0,
			activeCup: null,
			casesBought: 0,
			recruits: emptySeats,
			offers: { entry: [], support: [], rifler: [], sniper: [], leader: [] },
			player: { seat: 'leader', isIn: true },
			...newRunFields,
		},
		{ ...dataOf('run-v2.json'), money: num('1.2345678901234567e4321'), ...newRunFields },
		{ ...dataOf('run-v3.json'), money: num('1.2345678901234567e4321') },
	],
	permanent: [
		{
			rng: [27, 56623167, 14683170, 6],
			inventory: [
				{
					id: 1,
					itemId: 'placeholder-item-a',
					stars: 1,
					wear: 0,
					origin: { kind: 'case', caseId: 'placeholder-case' },
					locked: false,
				},
				{
					id: 3,
					itemId: 'placeholder-item-b',
					stars: 5,
					wear: 0,
					origin: { kind: 'case', caseId: 'placeholder-case' },
					locked: false,
				},
			],
			nextCopyId: 4,
			unopenedCases: {},
			rangeCaseProgress: 0,
			spares: { blue: noSpares, purple: noSpares, pink: noSpares, red: noSpares, gold: noSpares },
			loadouts: {
				entry: emptyLoadout,
				support: emptyLoadout,
				rifler: emptyLoadout,
				sniper: emptyLoadout,
				leader: emptyLoadout,
			},
			renown: num(0),
			treeLevels: { 'placeholder-root': 1 },
			ascensions: 0,
			bestCircuit: 0,
			subOutUnlocked: false,
			coachUnlocked: false,
			coachEnabled: false,
			starredAliases: emptySeats,
			lastRunAliases: [],
			latestDay: null,
			...newPermanentFields,
		},
		{
			...dataOf('permanent-v2.json'),
			renown: num('1.23e45'),
			spares: {
				blue: { count: 29, bestWear: 0.01, laterWears: [] },
				purple: noSpares,
				pink: noSpares,
				red: noSpares,
				gold: noSpares,
			},
			...newPermanentFields,
			coachEnabled: true,
		},
		{
			...dataOf('permanent-v3.json'),
			renown: num('1.23e45'),
			...newPermanentFields,
			coachEnabled: true,
		},
		{
			...dataOf('permanent-v4.json'),
			renown: num('1.23e45'),
			coachEnabled: true,
		},
		{ ...dataOf('permanent-v5.json'), renown: num('1.23e45') },
	],
};

describe.each([
	{ section: runSection, values: expected.run },
	{ section: permanentSection, values: expected.permanent },
])('$section.name fixtures', ({ section, values }) => {
	const files = readdirSync(DIRECTORY).filter((file) => file.startsWith(`${section.name}-v`));

	it('cover every version up to the current one', () => {
		const versions = Array.from({ length: currentVersion(section) }, (_, index) => index + 1);
		expect(files.sort()).toEqual(versions.map((version) => `${section.name}-v${version}.json`));
		expect(values).toHaveLength(versions.length);
	});

	it.each(values.map((value, index) => ({ file: `${section.name}-v${index + 1}.json`, value })))(
		'$file still loads',
		({ file, value }) => {
			// The two sections have different value types, and this test only compares the result.
			const decode = decodeSection as (target: unknown, stored: unknown) => unknown;
			expect(decode(section, JSON.parse(read(file)))).toEqual(value);
		},
	);

	it('match what the current version writes', () => {
		const latest = dataOf(`${section.name}-v${currentVersion(section)}.json`);
		expect((section.encode as (input: unknown) => unknown)(values.at(-1))).toEqual(latest);
	});
});

it('copies from version 1 get a rolled wear that never changes', () => {
	const stored = JSON.parse(read('permanent-v1.json')) as { data: object };
	const data = { ...stored.data, rng: seedRng('cscremental') };
	const { inventory } = decodeSection(permanentSection, { ...stored, data });
	expect(inventory.map(({ wear }) => wear)).toEqual([0.657573, 0.160733]);
});

it.each([
	[0, []],
	[1, []],
	[30, []],
	[31, [1]],
	[60, [1]],
	[95, [1, 1, 1]],
])('%d spare copies from version 2 keep their count and best wear', (count, laterWears) => {
	const stored = JSON.parse(read('permanent-v2.json')) as { data: { spares: object } };
	const old = { count, bestWear: 0.0312 };
	const data = { ...stored.data, spares: { ...stored.data.spares, blue: old, red: old } };
	const { spares } = decodeSection(permanentSection, { ...stored, data });
	expect(spares.blue).toEqual({ ...old, laterWears });
	expect(spares.red).toEqual({ ...old, laterWears });
	expect(spares.pink).toEqual(noSpares);
});
