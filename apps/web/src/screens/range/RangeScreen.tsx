import type { CosmeticKind } from '@cscremental/content';
import { headHitboxScale, lookInUse } from '@cscremental/sim';
import { Choice } from '../../ui/Choice.tsx';
import { isFocusUnlocked } from '../../game/focus.ts';
import { expectedIncome } from '../../game/recent-shooting.ts';
import type { ScreenProps } from '../../ui/screens.ts';
import { AimUpgrades } from './AimUpgrades.tsx';
import { RangeCup } from './RangeCup.tsx';
import { latestFocusGain } from './impacts.ts';
import { RangeStatus } from './RangeStatus.tsx';
import { Stage } from './Stage.tsx';
import { startHint } from './start-hint.ts';
import { useImpacts } from './use-impacts.ts';
import { useShooting } from './use-shooting.ts';
import '../../art/tours/tours.css';
import './range.css';

const AIM_OPTIONS = [
	{ value: 'free', label: 'Free aim' },
	{ value: 'lanes', label: 'Five lanes' },
] as const;

export function RangeScreen(props: ScreenProps) {
	const { snapshot, content, dispatch, subscribeToEvents } = props;
	const { state } = snapshot;
	const { range } = state.session;
	const look = (kind: CosmeticKind) => lookInUse(state, content, kind)?.id ?? null;
	const perSecond = expectedIncome(snapshot, content);
	const shooting = useShooting(props);
	const impacts = useImpacts(range.targets, subscribeToEvents, shooting.lastAim);
	const isNew =
		state.permanent.ascensions === 0 &&
		state.run.money.eq(0) &&
		Object.keys(state.run.upgradeLevels).length === 0;
	const { player } = state.run;
	const focusUnlocked = isFocusUnlocked(state);

	return (
		<div className="range-screen">
			<div className="range-main">
				<div className="range-play">
					<RangeCup state={state} content={content} subscribeToEvents={subscribeToEvents} />
					<Stage
						range={range}
						impacts={impacts}
						looks={{
							rangeBackdrop: look('rangeBackdrop'),
							targetLook: look('targetLook'),
							hitEffect: look('hitEffect'),
						}}
						headScale={headHitboxScale(state, content)}
						shooting={shooting}
						onSubIn={player.isIn ? null : () => dispatch({ type: 'subIn', seat: player.seat })}
					/>
				</div>
				{isNew && player.isIn && <p className="range-hint">{startHint(range.mode)}</p>}
				<RangeStatus
					{...{ state, content, dispatch, focusUnlocked }}
					focusGain={latestFocusGain(impacts)}
				/>
			</div>
			<div className="range-side">
				<AimUpgrades {...{ state, content, perSecond, dispatch, focusUnlocked }} />
				<Choice
					label="How you aim"
					description="Five lanes needs no exact aim. Use keys 1 to 5, or tap a lane."
					value={range.mode === 'lanes' ? 'lanes' : 'free'}
					options={AIM_OPTIONS}
					onChange={(value) => shooting.setLanes(value === 'lanes')}
				/>
			</div>
		</div>
	);
}
