import type { ReactNode } from 'react';

const STARS =
	'M12 9v.1M26 21v.1M38 6v.1M52 15v.1M63 27v.1M71 8v.1M88 18v.1M97 5v.1M106 29v.1M149 34v.1M8 33v.1M142 6v.1M47 33v.1M155 14v.1M80 35v.1';
const ARCHES = [4, 44, 84, 124];
const TILES = Array.from({ length: 20 }, (_, index) => index * 8 + 4);

/** An awning with 6 stripes of 6 units, hanging from `y`. */
function Awning({ x, y, color }: { x: number; y: number; color: string }) {
	return (
		<g transform={`translate(${x} ${y})`}>
			<path d="M3 0H33L36 11H0z" fill={color} />
			<path d="M8 0h5l-1 11H6zM18 0h5l1 11h-6zM28 0h5l3 11h-6z" fill="#4c4138" />
			<path d="M0 11h6a3 3 0 0 1-6 0zM12 11h6a3 3 0 0 1-6 0zM24 11h6a3 3 0 0 1-6 0z" fill={color} />
			<path
				d="M6 11h6a3 3 0 0 1-6 0zM18 11h6a3 3 0 0 1-6 0zM30 11h6a3 3 0 0 1-6 0z"
				fill="#4c4138"
			/>
		</g>
	);
}

/**
 * Scenes for the range, 160 by 100 with the floor at 87. Everything stays darker than a target, and
 * nothing in them is round and bright like one. They have no `id` attributes, because a preview may
 * be on the same page.
 */
export const RANGE_BACKDROPS: Readonly<Record<string, ReactNode>> = {
	'long-noon-backdrop-market': (
		<>
			<path d="M0 0H160V87H0z" fill="#33263a" />
			<path d="M0 22H160V87H0z" fill="#472e3c" />
			<path d="M0 40H160V87H0z" fill="#50323a" />
			<path
				d="M0 47H14V41H30V50H44V36l6-5 6 5V50H78V43H96V51H112V38H126V47H142V42H160V87H0z"
				fill="#33262f"
			/>
			<path d="M19 46v3M86 47v3M118 43v4M148 47v3" stroke="#a8743f" strokeWidth="1.5" />
			<path
				d="M5 55V87M37 55V87M63 60V87M95 60V87M121 54V87M153 54V87"
				stroke="#241a20"
				strokeWidth="1.6"
			/>
			<path d="M6 66H36V87H6zM64 70H94V87H64zM122 66H152V87H122z" fill="#2a1e24" />
			<path d="M4 73H38V76H4zM62 76H96V79H62zM120 73H154V76H120z" fill="#5a4332" />
			<path
				d="M9 73q0-5 3-5t3 5zM17 73q0-5 3-5t3 5zM67 76v-6h5v6zM74 76v-4h7v4zM84 76q0-6 3-6t3 6zM126 73v-5h9v5zM138 73q0-5 3-5t3 5z"
				fill="#6f4a37"
			/>
			<Awning x={3} y={44} color="#4a2a2b" />
			<Awning x={61} y={49} color="#1f4542" />
			<Awning x={119} y={43} color="#4a2a2b" />
			<path d="M0 6Q40 22 80 9T160 8" fill="none" stroke="#1d151c" strokeWidth=".6" />
			<path
				d="M22 12.500v3M50 14.500v3M80 9v3M108 5v3M136 5v3"
				stroke="#c08a4b"
				strokeWidth="1.8"
			/>
			<path d="M0 87H160V100H0z" fill="#2a2022" />
			<path d="M0 87H160M18 92H52M70 95H118M126 91H150" stroke="#5a4332" strokeWidth=".6" />
		</>
	),
	'long-noon-backdrop-quarry': (
		<>
			<path d="M0 0H160V87H0z" fill="#434343" />
			<path d="M0 12H36V22H58V30H104V20H128V9H160V87H0z" fill="#53452f" />
			<path d="M0 34H26V45H62V52H98V42H134V32H160V87H0z" fill="#453a2d" />
			<path d="M0 58H40V68H120V56H160V87H0z" fill="#3d3329" />
			<path
				d="M0 12H36V22H58V30H104V20H128V9H160M0 34H26V45H62V52H98V42H134V32H160M0 58H40V68H120V56H160"
				fill="none"
				stroke="#7d6a4f"
				strokeWidth=".8"
			/>
			<path
				d="M12 12V34M24 22V34M46 30V45M72 30V52M88 30V52M112 20V42M146 9V32M10 45V58M44 52V68M80 52V68M108 52V68M128 42V56M148 42V56M20 68V87M60 68V87M100 68V87M140 66V87"
				stroke="#332a21"
				strokeWidth=".7"
			/>
			<path
				d="M140 56 118 10M140 56 146 18M118 10 146 18M122 11V48"
				fill="none"
				stroke="#2a221b"
				strokeWidth="1.4"
			/>
			<path d="M116 48h12v7h-12z" fill="#7a6850" stroke="#2a221b" strokeWidth=".7" />
			<path d="M8 72H30V87H8z" fill="#695843" />
			<path d="M6 69H32V73H6z" fill="#7d6a4f" />
			<path d="M10 69V56M28 69V56M8 56H30" stroke="#2a221b" strokeWidth="1.4" />
			<path d="M19 56v7" stroke="#8f8064" strokeWidth=".6" />
			<path d="M0 87H160V100H0z" fill="#2b241c" />
			<path
				d="M0 87H160M30 91l6 2M64 94l9-2M96 92l5 3M130 93l8-2"
				stroke="#6b5a43"
				strokeWidth=".7"
			/>
		</>
	),
	'long-noon-backdrop-dunes': (
		<>
			<path d="M0 0H160V87H0z" fill="#111b33" />
			<path d="M0 20H160V87H0z" fill="#17243f" />
			<path d="M0 38H160V87H0z" fill="#20304c" />
			<path d={STARS} stroke="#8193b3" strokeWidth=".8" strokeLinecap="round" />
			<path d="M128 10a10 10 0 1 0 9 14 8 8 0 0 1-9-14z" fill="#8b9ab2" />
			<path d="M0 56Q28 42 58 54T116 50 160 54V87H0z" fill="#2b3a55" />
			<path d="M58 54Q88 44 116 50 96 54 84 66 74 56 58 54z" fill="#384966" />
			<path d="M0 68Q34 54 74 68T160 62V87H0z" fill="#253249" />
			<path d="M0 68Q34 54 74 68 44 66 26 84L0 87z" fill="#314159" />
			<path d="M104 76 118 60 134 76zM118 60v-4" fill="#141d2e" stroke="#141d2e" />
			<path d="m116 76 2-8 3 8z" fill="#b87f42" />
			<path d="M0 80Q44 70 92 80T160 76V87H0z" fill="#1c273b" />
			<path d="M0 87H160V100H0z" fill="#141c2b" />
			<path
				d="M0 87H160M10 92Q40 89 70 92M84 96Q114 93 150 96"
				fill="none"
				stroke="#3a4b67"
				strokeWidth=".6"
			/>
		</>
	),
	'long-noon-backdrop-courtyard': (
		<>
			<path d="M0 0H160V87H0z" fill="#4a3f31" />
			<path d="M0 0H160V9H0z" fill="#3d3428" />
			<path d="M0 9H160V17H0z" fill="#1b504c" />
			<g fill="#7f745c">
				{TILES.map((x) => (
					<path key={x} d={`M${x} 10l3 3-3 3-3-3z`} />
				))}
			</g>
			{ARCHES.map((x) => (
				<g key={x} transform={`translate(${x} 0)`}>
					<path d="M-2 87V46Q-4 24 16 21 36 24 34 46V87z" fill="#594b39" />
					<path d="M3 87V47Q0 30 16 26 32 30 29 47V87z" fill="#332b24" />
					<path d="M8 87V52Q6 39 16 36 26 39 24 52V87z" fill="#26201c" />
					<path d="M-2 50H3V54H-2zM29 50h5v4h-5z" fill="#1b504c" />
				</g>
			))}
			<path
				d="M0 78H7V87H0zM33 78H47V87H33zM73 78H87V87H73zM113 78h14v9h-14zM153 78h7v9h-7z"
				fill="#1b504c"
			/>
			<path d="M0 87H160V100H0z" fill="#4a3e30" />
			<path d="M30 87H130L146 100H14z" fill="#594b39" />
			<path
				d="M0 87H160M80 87V100M55 87 47 100M105 87l8 13M20 93H140"
				stroke="#332b24"
				strokeWidth=".6"
			/>
		</>
	),
};
