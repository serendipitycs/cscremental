import type { Content } from '@cscremental/content';
import {
	focusBonus,
	hasAimUnlock,
	RANGE,
	TICKS_PER_SECOND,
	type GameState,
} from '@cscremental/sim';
import type { CSSProperties } from 'react';
import { Meter } from '../../ui/Meter.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import type { FocusGain } from './impacts.ts';
import { percent } from './percent.ts';

interface Props {
	state: GameState;
	content: Content;
	dispatch: ScreenProps['dispatch'];
	focusUnlocked: boolean;
	focusGain: FocusGain | null;
}

/** Ammo, streak and Focus, right below the targets. */
export function RangeStatus(props: Props) {
	const { state, content, dispatch, focusUnlocked, focusGain } = props;
	const { ammo, reloadTicksLeft, streak, focus } = state.session.range;
	const reloaded =
		reloadTicksLeft === null
			? null
			: 1 - reloadTicksLeft / (RANGE.reloadSeconds * TICKS_PER_SECOND);

	return (
		<section className="range-status" aria-label="Your aim">
			<div className="range-ammo">
				<p>
					<span className="label">Ammo</span>{' '}
					<span className="number" data-testid="ammo">
						{ammo} / {RANGE.magazineSize}
					</span>
				</p>
				<div className="range-magazine" aria-hidden="true">
					{Array.from({ length: RANGE.magazineSize }, (_, index) => (
						<i key={index} className={index < ammo ? 'range-round' : 'range-round range-spent'} />
					))}
					{reloaded !== null && (
						<div className="range-reload" style={{ '--reloaded': reloaded } as CSSProperties} />
					)}
				</div>
				{!hasAimUnlock(state, content, 'autoReload') && (
					<button
						type="button"
						disabled={reloaded !== null || ammo >= RANGE.magazineSize}
						onClick={() => dispatch({ type: 'reload' })}
					>
						{reloaded === null ? 'Reload' : 'Reloading'}
					</button>
				)}
			</div>
			<Meter
				label="Streak"
				value={streak / RANGE.maxStreak}
				text={`${streak} ${streak === 1 ? 'hit' : 'hits'}, +${percent(streak * RANGE.streakBonus)} pay`}
			/>
			{focusUnlocked && state.run.player.isIn && (
				<Meter
					label="Focus"
					value={focus}
					text={`+${percent(focusBonus(state, content))} team income`}
					tone="team"
					gain={
						focusGain && (
							// A new key for each hit, so its animation starts again.
							<span key={focusGain.id} className="range-focus-gain" aria-hidden="true">
								{focusGain.gain > 0 ? `+${percent(focusGain.gain)}` : 'Full'}
							</span>
						)
					}
				/>
			)}
		</section>
	);
}
