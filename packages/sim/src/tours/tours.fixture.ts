import { buildContent, type ContentFiles } from '@cscremental/content';
import { contentFiles } from '../content.fixture.ts';

type Entry = { readonly id: string; readonly [field: string]: unknown };

const files = (kind: string, entries: readonly Entry[]): ContentFiles =>
	Object.fromEntries(
		entries.map((entry) => [
			`${kind}/${entry.id}.json`,
			{ name: entry.id, description: `Test content: ${entry.id}`, ...entry },
		]),
	);

const daily = (id: string, type: string, goal: object, seasonId?: string): Entry => ({
	id,
	cadence: 'daily',
	type,
	goal,
	seasonId,
});
const weekly = (id: string, goal: object, seasonId?: string): Entry => ({
	id,
	cadence: 'weekly',
	type: 'team',
	goal,
	seasonId,
});

/** Tiers 1 to 30: a cosmetic and a case in turn, except for the last one and the ones below. */
const SPECIAL_TIERS: Readonly<Record<number, object>> = {
	5: { kind: 'renown', bestRuns: 1 },
	10: { kind: 'itemChoice', rarity: 'pink' },
};
const COSMETIC_KINDS = ['badgeFrame', 'rangeBackdrop', 'targetLook', 'hitEffect'] as const;
const signatureId = (seasonId: string, kind: string) =>
	`${seasonId}-signature-${kind.toLowerCase()}`;
const track = (seasonId: string) =>
	Array.from({ length: 30 }, (_, index) => {
		const tier = index + 1;
		const cosmetic = { kind: 'cosmetic', cosmeticId: `${seasonId}-look-${tier}` };
		if (tier === 30) {
			const cosmeticIds = COSMETIC_KINDS.map((kind) => signatureId(seasonId, kind));
			return { kind: 'signatureLook', cosmeticIds };
		}
		return SPECIAL_TIERS[tier] ?? (tier % 2 === 0 ? { kind: 'cases', count: 1 } : cosmetic);
	});

const season = (id: string, startsOn: string): ContentFiles => {
	const weeklies = [1, 2, 3, 4, 5, 6].map((week) => `${id}-week-${week}`);
	return {
		...files('items', [
			{ id: `${id}-sidearm`, rarity: 'blue', slot: 'sidearm', seasonId: id },
			{ id: `${id}-blade`, rarity: 'purple', slot: 'blade', seasonId: id },
			{ id: `${id}-gloves`, rarity: 'pink', slot: 'gloves', seasonId: id },
		]),
		...files('cases', [
			{
				id: `${id}-box`,
				price: '6e4',
				laterRuns: { feeShare: 0.0005, priceGrowth: 1.6 },
				drops: [{ itemId: `${id}-sidearm`, weight: 1 }],
			},
		]),
		...files('contracts', [
			daily(`${id}-cups`, 'team', { kind: 'cups', target: 3 }, id),
			...weeklies.map((week) => weekly(week, { kind: 'tourCups', target: 1 }, id)),
		]),
		...files('cosmetics', [
			...Array.from({ length: 15 }, (_, index) => ({
				id: `${id}-look-${index * 2 + 1}`,
				kind: COSMETIC_KINDS[index % COSMETIC_KINDS.length],
			})),
			...COSMETIC_KINDS.map((kind) => ({ id: signatureId(id, kind), kind })),
		]),
		...files('seasons', [{ id, startsOn, caseId: `${id}-box`, weeklies, track: track(id) }]),
	};
};

/**
 * Two seasons with a week between them: `harbor` from Monday, January 11 to February 21, 2027, and
 * `summit` from March 1 to April 11.
 */
export const tourFiles: ContentFiles = {
	...season('harbor', '2027-01-11'),
	...season('summit', '2027-03-01'),
	...files('contracts', [
		daily('headshots', 'range', { kind: 'headshots', target: 40 }),
		daily('streak', 'range', { kind: 'streak', target: 20 }),
		daily('two-cups', 'team', { kind: 'cups', target: 2 }),
		daily('five-cups', 'team', { kind: 'cups', target: 5 }),
		daily('level-10', 'team', { kind: 'trainingLevel', target: 10 }),
		daily('level-30', 'team', { kind: 'trainingLevel', target: 30 }),
		daily('income-300', 'team', { kind: 'income', target: 300 }),
		daily('income-600', 'team', { kind: 'income', target: 600 }),
		daily('blue-cup', 'loadout', { kind: 'cupsWearing', wearing: 'onlyBlue', target: 1 }),
		daily('tour-cup-item', 'loadout', { kind: 'cupsWearing', wearing: 'tourItem', target: 1 }),
		weekly('any-week', { kind: 'cups', target: 20 }),
	]),
};

export const tourContent = buildContent({ ...contentFiles, ...tourFiles });
