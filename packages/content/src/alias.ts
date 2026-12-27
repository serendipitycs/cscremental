import type { Content } from './build.ts';
import type { Role } from './schema.ts';

const CALLSIGNS: Readonly<Record<Role, string>> = {
	entry: 'Entry',
	support: 'Support',
	rifler: 'Rifler',
	sniper: 'Sniper',
	leader: 'Leader',
};

/**
 * The name to show for a recruit. An alias that was removed from the game becomes a neutral
 * callsign such as "Sniper 12", which stays the same for the same id.
 */
export function recruitName(
	{ aliases }: Pick<Content, 'aliases'>,
	aliasId: string,
	role: Role,
): string {
	const alias = aliases.get(aliasId)?.alias;
	if (alias !== undefined) return alias;
	let hash = 0;
	for (let index = 0; index < aliasId.length; index++) {
		hash = (hash * 31 + aliasId.charCodeAt(index)) % 9973;
	}
	return `${CALLSIGNS[role]} ${(hash % 99) + 1}`;
}
