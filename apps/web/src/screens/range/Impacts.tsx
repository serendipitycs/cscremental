import { RANGE_WIDTH } from '@cscremental/sim';
import { useFormat } from '../../ui/use-format.ts';
import { HIT_EFFECTS } from '../../art/tours/hit-effects.tsx';
import { TargetDrawing } from './targets/index.tsx';
import { LEAST_PAY } from './impacts.ts';
import { percent } from './percent.ts';
import type { ShownImpact } from './use-impacts.ts';

interface FallenProps {
	impacts: readonly ShownImpact[];
	targetLook: string | null;
}

/** Targets that just fell. They lie behind the ones that still stand. */
export function FallenTargets({ impacts, targetLook }: FallenProps) {
	return impacts.map(
		(impact) =>
			impact.kind === 'hit' &&
			impact.falls && (
				<g key={impact.id} transform={`translate(${impact.target.body.x} ${impact.target.body.y})`}>
					<g className="target-fallen">
						<TargetDrawing target={impact.target} look={targetLook} headScale={1} />
					</g>
				</g>
			),
	);
}

const SPARKS = 'M0-4V-7M3.5-2 6-3.5M3.5 2 6 3.5M0 4V7M-3.5 2-6 3.5M-3.5-2-6-3.5';

interface ImpactsProps {
	impacts: readonly ShownImpact[];
	hitEffect: string | null;
}

export function Impacts({ impacts, hitEffect }: ImpactsProps) {
	const effect =
		hitEffect !== null && Object.hasOwn(HIT_EFFECTS, hitEffect) ? HIT_EFFECTS[hitEffect] : null;
	const { amount } = useFormat();
	return impacts.map((impact) => {
		const { id, at } = impact;
		const place = `translate(${at.x} ${at.y})`;
		if (impact.kind === 'miss') {
			return (
				<g key={id} className="impact-miss" transform={place}>
					<circle className="impact-hole" r="0.9" />
					<circle className="impact-dust" r="2.4" />
					<text className="impact-text" x={textX(at.x)} y={textY(at.y, 5)}>
						Miss
					</text>
				</g>
			);
		}
		const { reward } = impact;
		const isHead = impact.zone === 'head';
		return (
			<g key={id} className={isHead ? 'impact-head' : 'impact-body'} transform={place}>
				{effect ? (
					effect[impact.zone]
				) : (
					<>
						<circle className="impact-ring" r={isHead ? 6 : 4.5} />
						{isHead && <path className="impact-sparks" d={SPARKS} />}
					</>
				)}
				<path className="impact-mark" d="M-3-3-1.2-1.2M3-3 1.2-1.2M-3 3-1.2 1.2M3 3 1.2 1.2" />
				<text className="impact-text" x={textX(at.x)} y={textY(at.y, 8)}>
					{impact.isPair && 'Pair '}
					{reward.pay.gte(LEAST_PAY) ? `+${amount(reward.pay)}` : '+0'}
				</text>
				{(reward.focusGain > 0 || reward.focus >= 1) && (
					<text
						className="impact-text impact-focus"
						x={textX(at.x)}
						y={textY(at.y, 8) + (textY(at.y, 8) < 0 ? -5 : 5)}
					>
						{reward.focus >= 1 && reward.focusGain === 0
							? 'Focus full'
							: `+${percent(reward.focusGain)} Focus`}
					</text>
				)}
			</g>
		);
	});
}

const HALF_TEXT = 24;
/** Moves the text inwards near the left and right edges, where it would be cut off. */
const textX = (x: number) => Math.min(Math.max(x, HALF_TEXT), RANGE_WIDTH - HALF_TEXT) - x;

/** Above the impact, or below it when there is no room above. */
const textY = (y: number, distance: number) => (y - distance < 8 ? distance + 5 : -distance);
