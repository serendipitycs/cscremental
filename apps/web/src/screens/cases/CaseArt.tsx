import { RARITIES } from '@cscremental/sim';
import { CASE_LOOKS } from '../../art/tours/case-looks.tsx';
import '../../art/tours/tours.css';
import { RARITY_SHAPES } from '../../art/items/RarityMark.tsx';

interface Props {
	caseId: string;
	/** Lamps that are on, from blue up. */
	lit?: number;
	open?: boolean;
}

/** An original equipment case. Its five lamps carry the rarity shapes from most common to rarest. */
export function CaseArt({ caseId, lit = 0, open = false }: Props) {
	const look = Object.hasOwn(CASE_LOOKS, caseId) ? CASE_LOOKS[caseId] : null;
	return (
		<svg
			className={`case-art ${open ? 'case-art-open' : ''} ${look?.className ?? ''}`}
			viewBox="0 0 240 180"
			aria-hidden="true"
		>
			<path className="case-inside" d="M34 82H206V96H34z" />
			<g className="case-lid">
				<path className="case-line" d="M88 24V11H152V24" />
				<path className="case-shell-lit" d="M26 42 46 22H194L214 42V84H26z" />
				<path className="case-shell" d="M26 54H214V84H26z" />
				<path className="case-edge" d="M62 23v60M178 23v60" />
				{look?.lid ?? (
					<path
						className="case-stencil"
						d="M106 66V52l7-3v17zM117 66V44l7-3v25zM128 66V36l7-3v33z"
					/>
				)}
			</g>
			<g>
				<path className="case-shell" d="M22 88H218V148L200 168H40L22 148z" />
				<path className="case-shell-deep" d="M22 144H218V148L200 168H40L22 148z" />
				{look?.front}
				<path className="case-panel" d="M36 98H204V136H36z" />
				<path className="case-wire" d="M52 117H188" />
				{RARITIES.map((rarity, index) => (
					<g
						key={rarity}
						className={`case-lamp rarity-${rarity}${index < lit ? ' case-lamp-lit' : ''}`}
						transform={`translate(${52 + index * 34} 117)`}
					>
						<path className="case-lamp-glow" d="M-19-23H19V23H-19z" />
						<path className="case-lamp-plate" d="M-12-13H8L12-9V13H-8L-12 9z" />
						<path
							className="case-lamp-shape"
							d={RARITY_SHAPES[rarity]}
							transform="translate(-7 -7) scale(0.875)"
						/>
					</g>
				))}
			</g>
			<g className="case-clasps">
				<path d="M44 76H58V96H44zM182 76H196V96H182z" />
			</g>
		</svg>
	);
}
