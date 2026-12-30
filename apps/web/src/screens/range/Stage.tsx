import {
	LANES,
	RANGE_HEIGHT,
	RANGE_WIDTH,
	TICKS_PER_SECOND,
	type RangeState,
	type Target,
} from '@cscremental/sim';
import type { CSSProperties } from 'react';
import { Backdrop, Lanes } from './Backdrop.tsx';
import { FallenTargets, Impacts } from './Impacts.tsx';
import { TargetDrawing } from './targets/index.tsx';
import { PairLinks } from './targets/PairLinks.tsx';
import type { ShownImpact } from './use-impacts.ts';
import type { useShooting } from './use-shooting.ts';

/** The chosen cosmetics, or null for the normal look of a kind. */
export interface RangeLooks {
	readonly rangeBackdrop: string | null;
	readonly targetLook: string | null;
	readonly hitEffect: string | null;
}

interface Props {
	range: RangeState;
	impacts: readonly ShownImpact[];
	looks: RangeLooks;
	headScale: number;
	shooting: Pick<ReturnType<typeof useShooting>, 'shoot' | 'stageHandlers'>;
	/** Set while the player is out of the team, because nobody can shoot then. */
	onSubIn: (() => void) | null;
}

const HOW_TO_RELOAD = {
	mouse: 'Empty. Click or press R to reload.',
	touch: 'Empty. Tap to reload.',
	lanes: 'Empty. Press any lane to reload.',
};
/** A target dims for this long before it leaves. */
const LEAVING_TICKS = 4;

export function Stage({ range, impacts, looks, headScale, shooting, onSubIn }: Props) {
	const { mode, targets, ammo, reloadTicksLeft } = range;
	const isReloading = reloadTicksLeft !== null;
	const lit = new Set(targets.map(({ lane }) => lane));
	const message = onSubIn ? null : messageFor(range);

	return (
		<div
			className={isReloading || ammo === 0 ? 'range-stage range-stage-empty' : 'range-stage'}
			role="group"
			aria-label="Aim range"
			data-testid="range-stage"
			// A long press opens a menu on touch screens, right in the middle of holding to fire.
			onContextMenu={(event) => event.preventDefault()}
			{...shooting.stageHandlers}
		>
			<svg viewBox={`0 0 ${RANGE_WIDTH} ${RANGE_HEIGHT}`} aria-hidden="true">
				<Backdrop look={looks.rangeBackdrop} />
				{mode === 'lanes' && <Lanes lit={lit} />}
				<FallenTargets impacts={impacts} targetLook={looks.targetLook} headScale={headScale} />
				<PairLinks targets={targets} />
				{targets.map((target) => (
					<g
						key={target.id}
						data-target={target.id}
						className="target-place"
						style={placeOf(target)}
					>
						<g
							className={
								target.lifeTicks - target.ageTicks <= LEAVING_TICKS
									? 'target target-leaving'
									: 'target'
							}
						>
							<TargetDrawing target={target} look={looks.targetLook} headScale={headScale} />
						</g>
					</g>
				))}
				<Impacts impacts={impacts} hitEffect={looks.hitEffect} />
			</svg>
			{mode === 'lanes' && (
				<div className="range-lane-keys">
					{Array.from({ length: LANES }, (_, lane) => (
						<button
							key={lane}
							type="button"
							aria-label={laneLabel(lane, targets)}
							onClick={(event) => {
								// A click by pointer has already fired on press. Enter and Space count no clicks.
								if (event.detail === 0) shooting.shoot({ lane });
							}}
						>
							<kbd>{lane + 1}</kbd>
						</button>
					))}
				</div>
			)}
			{onSubIn && (
				<div className="range-closed">
					<p>Your team plays without you. Sub in to shoot and fill your Focus.</p>
					<button
						type="button"
						className="primary"
						// The press is for the button and not a shot at the range behind it.
						onPointerDown={(event) => event.stopPropagation()}
						onClick={onSubIn}
					>
						Sub in
					</button>
				</div>
			)}
			{message !== null && <p className="range-message">{message}</p>}
		</div>
	);
}

/** `--step` is how far it moves in one tick. The style sheet turns that into a smooth motion. */
function placeOf({ body, lane, speed }: Target): CSSProperties {
	return {
		'--x': `${body.x}px`,
		'--y': `${body.y}px`,
		'--step': `${lane === null ? speed / TICKS_PER_SECOND : 0}px`,
	} as CSSProperties;
}

function laneLabel(lane: number, targets: readonly Target[]): string {
	const inLane = targets.filter((target) => target.lane === lane);
	if (inLane.length === 0) return `Lane ${lane + 1}`;
	const hits = inLane.reduce((sum, { hitsLeft }) => sum + hitsLeft, 0);
	return `Lane ${lane + 1}, target up${hits > 1 ? `, ${hits} hits` : ''}`;
}

function messageFor({ mode, ammo, reloadTicksLeft }: RangeState): string | null {
	if (reloadTicksLeft !== null) return 'Reloading';
	if (ammo === 0) return HOW_TO_RELOAD[mode];
	return null;
}
