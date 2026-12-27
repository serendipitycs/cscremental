const LANES = [-900, -540, -180, 180, 540, 900];
const VANISHING = { x: 800, y: 330 };
const TARGETS = [
	{ x: 610, y: 520, scale: 0.95 },
	{ x: 760, y: 486, scale: 0.62 },
	{ x: 935, y: 556, scale: 1.3, lit: true },
	{ x: 1130, y: 500, scale: 0.75 },
	{ x: 1300, y: 640, scale: 2 },
];

/** An original drawing of the aim range, used behind the title. */
export function RangeArt() {
	return (
		<svg
			className="range-art"
			viewBox="0 0 1600 900"
			preserveAspectRatio="xMidYMid slice"
			aria-hidden="true"
		>
			<defs>
				<linearGradient id="art-floor" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#33424c" />
					<stop offset="1" stopColor="#0b0f13" />
				</linearGradient>
				<linearGradient id="art-back" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#4d626e" />
					<stop offset="1" stopColor="#2a3740" />
				</linearGradient>
				<linearGradient id="art-wall" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="#0d1217" />
					<stop offset="1" stopColor="#2b3842" />
				</linearGradient>
				<linearGradient id="art-plate" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#8fa3ae" />
					<stop offset="1" stopColor="#3f4f59" />
				</linearGradient>
				<radialGradient id="art-glow">
					<stop offset="0" stopColor="#e8ffd0" stopOpacity="0.5" />
					<stop offset="1" stopColor="#e8ffd0" stopOpacity="0" />
				</radialGradient>
			</defs>

			<path d="M0 0H1600V900H0z" fill="#0b0f13" />
			<path d="M0 0 520 200V460L0 900z" fill="url(#art-wall)" />
			<path d="M0 0 520 200V460L0 900z" fill="url(#art-wall)" transform="matrix(-1 0 0 1 1600 0)" />
			<path d="M0 0H1600L1080 200H520z" fill="#11181e" />
			<path d="M520 200h560v260H520z" fill="url(#art-back)" />
			<path d="M0 900 520 460h560l520 440z" fill="url(#art-floor)" />

			<g stroke="#0b0f13" strokeOpacity="0.35" strokeWidth="3">
				<path d="M632 200v260M744 200v260M856 200v260M968 200v260M520 330h560" />
				<path d="M130 50v740M260 100v580M390 150v420M1470 50v740M1340 100v580M1210 150v420" />
			</g>
			<g fill="#f3ffe2">
				<path d="M592-20h114l40 210h-34zM1008-20H894l-40 210h34z" opacity="0.8" />
			</g>
			<ellipse cx="800" cy="230" rx="520" ry="240" fill="url(#art-glow)" />

			<g stroke="#b6ec5a" strokeOpacity="0.32" strokeWidth="2.5">
				{LANES.map((offset) => {
					const top = 460;
					const share = (top - VANISHING.y) / (900 - VANISHING.y);
					return (
						<line
							key={offset}
							x1={VANISHING.x + offset * share}
							y1={top}
							x2={VANISHING.x + offset}
							y2="900"
						/>
					);
				})}
			</g>

			{TARGETS.map(({ x, y, scale, lit }) => (
				<g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
					<ellipse cx="0" cy="2" rx="40" ry="6" fill="#05080a" opacity="0.6" />
					<path d="M-3-30h6V0h16v4h-38V0h16z" fill="#1a232a" />
					<path
						d="M-9-108H9l4 9 23 9 5 14-6 38-14 10h-42l-14-10-6-38 5-14 23-9z"
						fill="url(#art-plate)"
						stroke={lit ? '#b6ec5a' : '#c4d3db'}
						strokeOpacity={lit ? 1 : 0.35}
						strokeWidth="2"
					/>
					<path
						d="m-8-146-8 8v18l8 11H8l8-11v-18l-8-8z"
						fill={lit ? '#b6ec5a' : 'url(#art-plate)'}
						stroke={lit ? '#e6ffb8' : '#c4d3db'}
						strokeOpacity={lit ? 1 : 0.35}
						strokeWidth="2"
					/>
					<path d="M-14-68h28M0-82v28" stroke="#0b0f13" strokeOpacity="0.45" strokeWidth="2.5" />
				</g>
			))}

			<g className="range-crosshair" stroke="#fff" strokeWidth="3.5" strokeLinecap="square">
				<path d="M0-34v18M0 16v18M-34 0h18M16 0h18" />
			</g>
		</svg>
	);
}
