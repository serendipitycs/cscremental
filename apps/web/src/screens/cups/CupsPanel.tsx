import type { Content } from '@cscremental/content';
import { nextCup, type GameState } from '@cscremental/sim';
import { useFormat } from '../../ui/use-format.ts';
import { cupName, cupRewards } from './cup-text.ts';

type Status = 'won' | 'playing' | 'next' | 'later';

const STATUS_TEXT: Readonly<Record<Status, string>> = {
	won: 'Won',
	playing: 'Playing',
	next: 'Next',
	later: 'Later',
};

/** The way to the first ascension. The endless circuits after it have one cup in view. */
export function CupsPanel({ state, content }: { state: GameState; content: Content }) {
	const { multiplier } = useFormat();
	const { circuit, cupsWon, activeCup } = state.run;
	const cup = nextCup(state, content);
	const current: Status = activeCup ? 'playing' : 'next';

	const statusOf = (index: number): Status =>
		index < cupsWon ? 'won' : index === cupsWon ? current : 'later';

	const rows =
		circuit === 1
			? [...content.cups.values()].map(({ id, name }, index) => ({
					id,
					name,
					status: statusOf(index),
					circuit,
				}))
			: cup
				? [{ id: cup.cupId, name: cupName(cup, content), status: current, circuit: cup.circuit }]
				: [];

	return (
		<section className="panel" aria-labelledby="cups-list-title">
			<header className="cups-heading">
				<h2 id="cups-list-title">{circuit === 1 ? 'Cups' : `Circuit ${circuit}`}</h2>
				<p className="muted number">
					{circuit === 1 ? `${cupsWon} of ${rows.length} won` : `${cupsWon} won in this run`}
				</p>
			</header>
			{rows.length > 0 && (
				<ol className="cups-ladder">
					{rows.map(({ id, name, status, circuit: cupCircuit }) => (
						<li
							key={id ?? 'circuit'}
							className={`cups-${status}`}
							aria-current={status === 'next' || status === 'playing' ? 'step' : undefined}
						>
							<div>
								<h3>{name}</h3>
								{status !== 'won' && (
									<p className="muted">
										{cupRewards(state, content, id, multiplier, cupCircuit).join(' · ')}
									</p>
								)}
							</div>
							<span className="label">{STATUS_TEXT[status]}</span>
						</li>
					))}
				</ol>
			)}
		</section>
	);
}
