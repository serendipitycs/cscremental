import type { Content, Cosmetic, CosmeticKind } from '@cscremental/content';
import type { Refusal } from '../rules.ts';
import type { GameState } from '../state.ts';
import { tiersReached } from './progress.ts';
import { seasonProgress, type TourState } from './state.ts';

/** Those from the tiers reached in all seasons, of one kind or of every kind. None are ever lost. */
export function ownedCosmetics(
	{ permanent }: GameState,
	content: Content,
	kind?: CosmeticKind,
): Cosmetic[] {
	const { tours } = permanent;
	if (!tours) return [];
	const owned = cosmeticsFrom(tours, content);
	return kind ? owned.filter((cosmetic) => cosmetic.kind === kind) : owned;
}

/** The cosmetic to show for a kind, or null for the normal look. */
export function lookInUse(
	{ permanent }: GameState,
	content: Content,
	kind: CosmeticKind,
): Cosmetic | null {
	const cosmeticId = permanent.tours?.looks[kind];
	const cosmetic = cosmeticId === undefined ? undefined : content.cosmetics.get(cosmeticId);
	return cosmetic?.kind === kind ? cosmetic : null;
}

export function chooseLook(
	tours: TourState,
	content: Content,
	kind: CosmeticKind,
	cosmeticId: string | null,
): TourState | Refusal {
	if (cosmeticId === null) {
		const looks = Object.entries(tours.looks).filter(([other]) => other !== kind);
		return { ...tours, looks: Object.fromEntries(looks) };
	}
	const cosmetic = content.cosmetics.get(cosmeticId);
	if (!cosmetic) return 'unknown-id';
	if (cosmetic.kind !== kind) return 'unavailable';
	if (!cosmeticsFrom(tours, content).includes(cosmetic)) return 'locked';
	return { ...tours, looks: { ...tours.looks, [kind]: cosmeticId } };
}

function cosmeticsFrom(tours: TourState, content: Content): Cosmetic[] {
	const ids = [...content.seasons.values()].flatMap((season) =>
		season.track
			.slice(0, tiersReached(season, seasonProgress(tours, season.id).marks))
			.flatMap((reward) => {
				if (reward.kind === 'cosmetic') return [reward.cosmeticId];
				return reward.kind === 'signatureLook' ? reward.cosmeticIds : [];
			}),
	);
	return ids.flatMap((id) => content.cosmetics.get(id) ?? []);
}
