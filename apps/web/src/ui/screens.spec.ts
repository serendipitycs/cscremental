import { createGameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { collectScreens, openPlaces, type ScreenDefinition } from './screens.ts';

const state = createGameState('seed');
const screen = (definition: Partial<ScreenDefinition>) => ({
	default: { place: 'team', title: 'Title', Component: () => null, ...definition } as const,
});

describe('screens', () => {
	it('are named after their folder and sorted by order, then name', () => {
		const screens = collectScreens({
			'../screens/recruits/screen.ts': screen({ order: 1 }),
			'../screens/cups/screen.ts': screen({ order: 2 }),
			'../screens/away/screen.ts': screen({ order: 2 }),
		});
		expect(screens.map(({ id }) => id)).toEqual(['recruits', 'away', 'cups']);
	});

	it('only open the places that have a screen, in the fixed order', () => {
		const screens = collectScreens({
			'../screens/tree/screen.ts': screen({ place: 'tree' }),
			'../screens/cups/screen.ts': screen({ place: 'team' }),
			'../screens/recruits/screen.ts': screen({ place: 'team' }),
		});
		const places = openPlaces(screens, state);
		expect(places.map(({ id, screens }) => [id, screens.map(({ id }) => id)])).toEqual([
			['team', ['cups', 'recruits']],
			['tree', ['tree']],
		]);
		expect(openPlaces([], state)).toEqual([]);
	});

	it('stay hidden until the player unlocks them', () => {
		const screens = collectScreens({
			'../screens/cases/screen.ts': screen({
				place: 'cases',
				isOpen: ({ permanent }) => permanent.inventory.length > 0,
			}),
		});
		expect(openPlaces(screens, state)).toEqual([]);

		const copy = { id: 1, itemId: 'a', stars: 1, origin: { kind: 'case', caseId: 'c' } } as const;
		const unlocked = { ...state, permanent: { ...state.permanent, inventory: [copy] } };
		expect(openPlaces(screens, unlocked).map(({ id }) => id)).toEqual(['cases']);
	});
});
