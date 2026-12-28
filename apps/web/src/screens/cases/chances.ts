import type { Content, Rarity } from '@cscremental/content';
import { RARITIES, type DropChance } from '@cscremental/sim';

export function rarityChances(
	drops: readonly DropChance[],
	content: Content,
): Readonly<Record<Rarity, number>> {
	const chanceOf = (rarity: Rarity) =>
		drops
			.filter(({ itemId }) => content.items.get(itemId)?.rarity === rarity)
			.reduce((sum, { chance }) => sum + chance, 0);
	return Object.fromEntries(RARITIES.map((rarity) => [rarity, chanceOf(rarity)])) as Record<
		Rarity,
		number
	>;
}

/** Two significant digits below 10%, so a small chance never reads as 0%. */
export function formatChance(chance: number): string {
	const percent = chance * 100;
	return `${percent >= 10 ? Number(percent.toFixed(1)) : Number(percent.toPrecision(2))}%`;
}
