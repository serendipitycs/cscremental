import type { Seat } from '@cscremental/content';
import { formatWait } from '@cscremental/format';
import {
	SEATS,
	TICKS_PER_SECOND,
	ticksUntilCoachSigns,
	type RecruitCommand,
	type SeatId,
} from '@cscremental/sim';
import { useEffect, useRef, useState } from 'react';
import { expectedIncome } from '../../game/recent-shooting.ts';
import type { ScreenProps } from '../../ui/screens.ts';
import { PlayerPanel } from './PlayerPanel.tsx';
import { offersToShow, seatHeadingId, starredFavouriteIsLocked } from './recruit-view.ts';
import { SeatCard } from './SeatCard.tsx';
import { SeatOffers } from './SeatOffers.tsx';
import './recruits.css';

type Props = Pick<ScreenProps, 'snapshot' | 'content' | 'dispatch'>;

/** The five seats: who holds them, who can be signed, and whether the player is in. */
export function RecruitsScreen({ snapshot, content, dispatch }: Props) {
	const { state } = snapshot;
	const { recruits, offers } = state.run;
	const perSecond = expectedIncome(snapshot, content);

	const [shownOffers, setShownOffers] = useState(offers);
	const nextOffers = offersToShow(shownOffers, offers);
	if (nextOffers !== shownOffers) setShownOffers(nextOffers);

	const isChoosing = ({ id }: Seat) => {
		const signed = recruits[id];
		return signed
			? nextOffers[id].some(({ aliasId }) => aliasId === signed.aliasId)
			: nextOffers[id].length > 0;
	};
	const seats = [...content.seats.values()];
	const choosing = seats.filter(isChoosing);
	const settled = seats.filter((seat) => !isChoosing(seat));
	const unsigned = SEATS.filter((seat) => !recruits[seat] && offers[seat].length > 0);
	const starHint = <StarHint lockedFavourite={starredFavouriteIsLocked(state, content)} />;

	const ticksLeft = ticksUntilCoachSigns(state);

	// Signing removes the pressed button, so the seat's heading takes the focus over.
	const signing = useRef<SeatId | null>(null);
	useEffect(() => {
		const seat = signing.current;
		if (seat === null || !recruits[seat]) return;
		signing.current = null;
		document.getElementById(seatHeadingId(seat))?.focus();
	}, [recruits]);
	const sign = (seat: SeatId, command: RecruitCommand) => {
		signing.current = seat;
		// Otherwise the focus would jump later, when the Coach signs someone for the seat.
		if (!dispatch(command).ok) signing.current = null;
	};

	return (
		<>
			{(unsigned.length === 0 || !state.permanent.coachUnlocked) && (
				<PlayerPanel state={state} dispatch={dispatch} />
			)}

			{choosing.length > 0 && (
				<section className="recruit-board" aria-label="Recruits to sign">
					{starHint}
					{choosing.map((seat) => (
						<SeatOffers
							key={seat.id}
							seat={seat}
							offers={nextOffers[seat.id]}
							perSecond={perSecond}
							state={state}
							content={content}
							dispatch={dispatch}
							onSign={(offer) => sign(seat.id, { type: 'signRecruit', seat: seat.id, offer })}
						/>
					))}
					{ticksLeft !== null && unsigned.length > 0 && (
						<div className="recruit-sign-all">
							<div>
								<p className="label">The Coach signs his picks in</p>
								<p>
									<span className="amount" role="timer">
										{formatWait(ticksLeft / TICKS_PER_SECOND)}
									</span>{' '}
									<span className="muted">
										Scroll, tap, press a key, sign or star anyone to restart the wait.
									</span>
								</p>
							</div>
							<button
								type="button"
								className="primary"
								onClick={() => sign(unsigned[0]!, { type: 'signCoachPicks' })}
							>
								{signAllLabel(unsigned.length)}
							</button>
						</div>
					)}
				</section>
			)}

			{settled.length > 0 && (
				<section className="recruit-team">
					<header>
						<h2>Team</h2>
						{choosing.length === 0 && starHint}
					</header>
					<ul>
						{settled.map((seat) => (
							<li key={seat.id}>
								<SeatCard seat={seat} state={state} content={content} dispatch={dispatch} />
							</li>
						))}
					</ul>
				</section>
			)}
		</>
	);
}

function StarHint({ lockedFavourite }: { lockedFavourite: boolean }) {
	return (
		<p className="muted">
			Star one recruit per seat. That seat then offers them first, starting with your next team.
			{lockedFavourite && " A starred recruit's favourite slot does nothing until that slot opens."}
		</p>
	);
}

function signAllLabel(count: number): string {
	if (count === SEATS.length) return `Sign all ${count}`;
	return count === 1 ? 'Sign the last one' : `Sign the other ${count}`;
}
