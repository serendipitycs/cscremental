import type { Content } from '@cscremental/content';
import type { Command, CommandResult, GameEvent, GameState } from '@cscremental/sim';
import type { ComponentType } from 'react';
import type { Snapshot } from '../game/session.ts';

/** The main destinations, in the order the navigation shows them. */
export const PLACES = [
	{ id: 'range', name: 'Range' },
	{ id: 'team', name: 'Team' },
	{ id: 'cases', name: 'Cases' },
	{ id: 'loadout', name: 'Loadout' },
	{ id: 'tree', name: 'Tree' },
	{ id: 'tour', name: 'Tour' },
] as const;

export type PlaceId = (typeof PLACES)[number]['id'];

export interface ScreenProps {
	readonly snapshot: Snapshot;
	readonly content: Content;
	/** The result says why nothing happened, or lists the events that the command caused. */
	readonly dispatch: (command: Command) => CommandResult;
	/** Delivers every event, also those that happen by themselves. Returns a function that stops it. */
	readonly subscribeToEvents: (listener: (event: GameEvent) => void) => () => void;
}

export interface ScreenDefinition {
	readonly place: PlaceId;
	/** The page heading, and the tab label when several screens share a place. */
	readonly title: string;
	/** Sorts the tabs within a place, lowest first. */
	readonly order?: number;
	/** Stretches the screen to the space between the bars, as the range needs. */
	readonly fill?: boolean;
	/** Hides the screen until the player has unlocked it. Leave it out to always show the screen. */
	readonly isOpen?: (state: GameState) => boolean;
	/** Called for every event, also while the screen is closed. */
	readonly onEvent?: (event: GameEvent) => void;
	/** Called when an import, a backup or a fresh start replaces the game. Forget its events here. */
	readonly onNewGame?: () => void;
	readonly Component: ComponentType<ScreenProps>;
}

export interface Screen extends ScreenDefinition {
	/** The name of the screen's folder. */
	readonly id: string;
}

export interface OpenPlace {
	readonly id: PlaceId;
	readonly name: string;
	readonly screens: readonly Screen[];
}

type ScreenModules = Record<string, { readonly default: ScreenDefinition }>;

/** Turns modules keyed by path, such as `../screens/range/screen.ts`, into sorted screens. */
export function collectScreens(modules: ScreenModules): Screen[] {
	return Object.entries(modules)
		.map(([path, module]) => ({ ...module.default, id: path.split('/').at(-2) ?? path }))
		.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
}

/** Leaves out every place that has no screen the player can use yet. */
export function openPlaces(screens: readonly Screen[], state: GameState): OpenPlace[] {
	return PLACES.map((place) => ({
		...place,
		screens: screens.filter(
			(screen) => screen.place === place.id && (screen.isOpen?.(state) ?? true),
		),
	})).filter((place) => place.screens.length > 0);
}

/** Every screen folder that exists. Adding `screens/<name>/screen.ts` is enough to register one. */
export const SCREENS = collectScreens(
	import.meta.glob<{ default: ScreenDefinition }>('../screens/*/screen.ts', { eager: true }),
);
