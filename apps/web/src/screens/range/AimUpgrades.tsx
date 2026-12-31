import type { AimUpgrade, Content } from '@cscremental/content';
import {
	bodyHitPay,
	countOf,
	isAimUpgradeShown,
	num,
	type GameState,
	type Num,
} from '@cscremental/sim';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { UpgradeRow } from './UpgradeRow.tsx';
import { useSettled } from './use-settled.ts';

interface Props {
	state: GameState;
	content: Content;
	perSecond: Num;
	dispatch: ScreenProps['dispatch'];
	focusUnlocked: boolean;
}

export function AimUpgrades({ state, content, perSecond, dispatch, focusUnlocked }: Props) {
	const { amount } = useFormat();
	const pay = bodyHitPay(state, content);
	const byPrice = [...content.aimUpgrades.values()]
		.filter(({ id }) => isAimUpgradeShown(state, id))
		.sort((a, b) => num(a.baseCost).cmp(b.baseCost));
	const isFinished = ({ id, maxLevel }: AimUpgrade) =>
		maxLevel !== undefined && countOf(state.run.upgradeLevels, id) >= maxLevel;
	const { settled, onPress } = useSettled(byPrice.filter(isFinished).map(({ id }) => id));
	const isSettled = ({ id }: AimUpgrade) => settled.includes(id);
	const upgrades = [
		...byPrice.filter((upgrade) => !isSettled(upgrade)),
		...byPrice.filter(isSettled),
	];

	return (
		<section className="panel range-upgrades">
			<h2>Range upgrades</h2>
			<p className="muted">
				A body hit is worth <span className="number">{amount(pay)}</span>, a headshot double.
				{focusUnlocked && ' Once your Focus earns more than that, hits fill the Focus bar instead.'}
			</p>
			<ul onPointerDownCapture={onPress}>
				{upgrades.map((upgrade) => (
					<UpgradeRow
						key={upgrade.id}
						{...{ upgrade, state, content, perSecond, dispatch }}
						isMax={isFinished(upgrade)}
						isSettled={isSettled(upgrade)}
					/>
				))}
			</ul>
		</section>
	);
}
