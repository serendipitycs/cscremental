import type { Content } from '@cscremental/content';
import {
	circuitMultiplier,
	cupMultiplier,
	incomeMultiplier,
	incomePerSecond,
	seatIncome,
	sourceIncome,
	squadIncomeMultiplier,
	type GameState,
} from '@cscremental/sim';
import { isFocusUnlocked } from '../../game/focus.ts';
import { useFormat } from '../../ui/use-format.ts';

/** Team income and the parts it is made of, in the order they are multiplied. */
export function IncomePanel({ state, content }: { state: GameState; content: Content }) {
	const { amount, multiplier } = useFormat();
	const { team, focus } = incomePerSecond(state, content);
	const sources = sourceIncome(state, content);
	const recruits = seatIncome(state, content);
	const cups = cupMultiplier(state, content);
	const circuits = circuitMultiplier(state, content);
	const items = incomeMultiplier(state, content);
	const squad = squadIncomeMultiplier(state, content);
	const afterCups = recruits.add(sources).mul(cups);
	const afterCircuits = afterCups.mul(circuits);
	const afterItems = afterCircuits.mul(items);
	return (
		<section className="panel cups-income" aria-labelledby="cups-income-title">
			<div>
				<h2 id="cups-income-title">Team income</h2>
				<p className="amount">
					{amount(team)} <small>per second</small>
				</p>
			</div>
			<dl>
				<Part label="Recruits" value={amount(recruits)} />
				{sources.gt(0) && <Part label="Circuit sources" value={`+${amount(sources)}`} />}
				<Part label="Cups won" value={amount(afterCups)} note={multiplier(cups)} />
				{circuits.gt(1) && (
					<Part label="Circuits" value={amount(afterCircuits)} note={multiplier(circuits)} />
				)}
				<Part label="Items and bonuses" value={amount(afterItems)} note={multiplier(items)} />
				{squad.gt(1) && <Part label="Second squad" value={amount(team)} note={multiplier(squad)} />}
				{isFocusUnlocked(state) && state.run.player.isIn && (
					<Part label="Your Focus adds" value={`+${amount(focus)}`} />
				)}
			</dl>
			{sources.gt(0) && (
				<p className="muted">
					A circuit source is income that opens when you win that circuit. Each level earns cash
					every second. You can buy more levels.
				</p>
			)}
		</section>
	);
}

function Part({ label, value, note }: { label: string; value: string; note?: string }) {
	return (
		<div>
			<dt className="label">{label}</dt>
			<dd className="number">
				{value}
				{note !== undefined && <small className="muted cups-income-note">{note}</small>}
			</dd>
		</div>
	);
}
