import { RANGE_WIDTH } from '@cscremental/sim';
import { useFormat } from '../../ui/use-format.ts';
import { TargetDrawing } from './targets/index.tsx';
import type { Reward } from './impacts.ts';
import { percent } from './percent.ts';
import type { ShownImpact } from './use-impacts.ts';

/** Targets that just fell. They lie behind the ones that still stand. */
export function FallenTargets({ impacts }: { impacts: readonly ShownImpact[] }) {
	return impacts.map(
		(impact) =>
			impact.kind === 'hit' &&
			impact.falls && (
				<g key={impact.id} transform={`translate(${impact.target.body.x} ${impact.target.body.y})`}>
					<g className="target-fallen">
						<TargetDrawing target={impact.target} />
					</g>
				</g>
			),
	);
}

const SPARKS = 'M0-4V-7M3.5-2 6-3.5M3.5 2 6 3.5M0 4V7M-3.5 2-6 3.5M-3.5-2-6-3.5';

export function Impacts({ impacts }: { impacts: readonly ShownImpact[] }) {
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
				<circle className="impact-ring" r={isHead ? 6 : 4.5} />
				{isHead && <path className="impact-sparks" d={SPARKS} />}
				<path className="impact-mark" d="M-3-3-1.2-1.2M3-3 1.2-1.2M-3 3-1.2 1.2M3 3 1.2 1.2" />
				<text
					className={reward.kind === 'pay' ? 'impact-text' : 'impact-text impact-focus'}
					x={textX(at.x)}
					y={textY(at.y, 8)}
				>
					{impact.isPair && 'Pair '}
					{rewardText(reward, amount)}
				</text>
			</g>
		);
	});
}

function rewardText(reward: Reward, amount: ReturnType<typeof useFormat>['amount']): string {
	switch (reward.kind) {
		case 'pay':
			return `+${amount(reward.pay)}`;
		case 'focus':
			return `+${percent(reward.gain)} Focus`;
		case 'fullFocus':
			return 'Focus full';
	}
}

const HALF_TEXT = 24;
/** Moves the text inwards near the left and right edges, where it would be cut off. */
const textX = (x: number) => Math.min(Math.max(x, HALF_TEXT), RANGE_WIDTH - HALF_TEXT) - x;

/** Above the impact, or below it when there is no room above. */
const textY = (y: number, distance: number) => (y - distance < 8 ? distance + 5 : -distance);
