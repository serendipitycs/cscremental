import { RANGE, SEATS } from '@cscremental/sim';
import { Choice } from '../../ui/Choice.tsx';
import { Meter } from '../../ui/Meter.tsx';
import type { PartProps } from './recruit-view.ts';

const POSITIONS = [
	{ value: 'in', label: 'In' },
	{ value: 'out', label: 'Out' },
] as const;
const FOCUS_BONUS = `${RANGE.maxFocusBonus * 100}%`;

/** Puts the player in or takes them out, or shows what is missing until they can. */
export function PlayerPanel({ state, dispatch }: Omit<PartProps, 'content'>) {
	const { player, recruits } = state.run;

	if (!state.permanent.subOutUnlocked) {
		const signed = SEATS.filter((seat) => recruits[seat]).length;
		return (
			<section className="panel recruit-player">
				<div>
					<h2>You&apos;re on the team</h2>
					<p className="muted">Sign a recruit for every seat, and you can sub yourself out.</p>
				</div>
				<Meter
					label="Signed"
					value={signed / SEATS.length}
					text={`${signed} of ${SEATS.length}`}
					tone="team"
				/>
			</section>
		);
	}

	return (
		<section className="panel recruit-player">
			<div>
				<h2>{player.isIn ? "You're in" : "You're out"}</h2>
				<p className="muted">
					{player.isIn
						? `A full Focus bar adds ${FOCUS_BONUS} to team income. If you stop shooting, you sub out by yourself.`
						: `The team earns its normal income. Sub in and shoot to add up to ${FOCUS_BONUS}.`}
				</p>
			</div>
			<Choice
				label="Your place"
				value={player.isIn ? 'in' : 'out'}
				options={POSITIONS}
				onChange={(position) =>
					dispatch(position === 'in' ? { type: 'subIn', seat: player.seat } : { type: 'subOut' })
				}
			/>
		</section>
	);
}
