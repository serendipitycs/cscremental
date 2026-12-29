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
import { useFormat } from '../../ui/use-format.ts';

/** Team income and the parts it is made of, in the order they are multiplied. */
export function IncomePanel({ state, content }: { state: GameState; content: Content }) {
	const { amount, multiplier } = useFormat();
	const { team, focus } = incomePerSecond(state, content);
	const sources = sourceIncome(state, content);
	const circuits = circuitMultiplier(state, content);
	return (
		<section className="panel cups-income" aria-labelledby="cups-income-title">
			<div>
				<h2 id="cups-income-title">Team income</h2>
				<p className="amount">
					{amount(team)} <small>per second</small>
				</p>
			</div>
			<dl>
				<Part label="Recruits" value={amount(seatIncome(state, content))} />
				{sources.gt(0) && <Part label="Circuit sources" value={`+${amount(sources)}`} />}
				<Part label="Cups won" value={multiplier(cupMultiplier(state, content))} />
				{circuits.gt(1) && <Part label="Circuits" value={multiplier(circuits)} />}
				<Part label="Items and bonuses" value={multiplier(incomeMultiplier(state, content))} />
				{squadIncomeMultiplier(state, content).gt(1) && (
					<Part label="Second squad" value={multiplier(squadIncomeMultiplier(state, content))} />
				)}
				{state.run.player.isIn && <Part label="Your Focus adds" value={`+${amount(focus)}`} />}
			</dl>
			{sources.gt(0) && (
				<p className="muted">
					A circuit source is income that opens when you win that circuit. Each level earns cash
					every second. You can buy more levels, and the Coach does too.
				</p>
			)}
		</section>
	);
}

function Part({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<dt className="label">{label}</dt>
			<dd className="number">{value}</dd>
		</div>
	);
}
