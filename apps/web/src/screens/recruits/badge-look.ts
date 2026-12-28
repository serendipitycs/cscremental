const SHAPES = ['shield', 'hexagon', 'circle', 'diamond', 'block', 'pennant'] as const;
/** Dark, so that every trim color stands out on every field. None is close to a rarity color. */
const FIELDS = [
	'#1f4e5f',
	'#5a3325',
	'#3f4a1f',
	'#27406b',
	'#4a3a2a',
	'#3b4654',
	'#1f5142',
	'#5b2f3f',
] as const;
const TRIMS = ['#f0e6d0', '#9fd8cf', '#e3b98a', '#cfd8e0', '#f2c9b8', '#c9d6a3'] as const;

const LOOKS = SHAPES.length * FIELDS.length * TRIMS.length;
/** Shares no factor with `LOOKS`, so neighboring ids look different and none of the first 288 match. */
const STEP = 113;

export interface BadgeLook {
	readonly shape: (typeof SHAPES)[number];
	readonly field: string;
	readonly trim: string;
}

/** Depends on the id alone, so a recruit looks the same in every run and on every device. */
export function badgeLook(aliasId: string): BadgeLook {
	const number = Number(/\d+$/.exec(aliasId)?.[0] ?? 0);
	const look = (number * STEP) % LOOKS;
	return {
		shape: SHAPES[look % SHAPES.length]!,
		field: FIELDS[Math.floor(look / SHAPES.length) % FIELDS.length]!,
		trim: TRIMS[Math.floor(look / (SHAPES.length * FIELDS.length))]!,
	};
}
