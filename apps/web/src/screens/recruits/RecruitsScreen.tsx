import type { Seat } from '@cscremental/content';
import { isSeatOpen, SEATS, type RecruitCommand, type SeatId } from '@cscremental/sim';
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

	const [openSeat, setOpenSeat] = useState<SeatId | null>(null);
	const canChoose = (seat: Seat) =>
		recruits[seat.id] === null &&
		isSeatOpen(state, content, seat.id) &&
		nextOffers[seat.id].length > 0;
	const seats = [...content.seats.values()];
	const unsigned = SEATS.filter((seat) => !recruits[seat] && offers[seat].length > 0);
	const teamFull = SEATS.every((seat) => recruits[seat] !== null);
	const starHint = <StarHint lockedFavourite={starredFavouriteIsLocked(state, content)} />;

	if (openSeat !== null && recruits[openSeat]) setOpenSeat(null);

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
		if (!dispatch(command).ok) signing.current = null;
	};

	const toggleSeat = (seat: SeatId) => {
		setOpenSeat((current) => (current === seat ? null : seat));
	};

	return (
		<>
			{(unsigned.length === 0 || !state.permanent.coachUnlocked) && (
				<PlayerPanel state={state} dispatch={dispatch} />
			)}

			<section className="recruit-team">
				<header>
					<h2>Team</h2>
					{starHint}
				</header>
				<ul>
					{seats.map((seat) => {
						const choosing = canChoose(seat);
						const expanded = choosing && openSeat === seat.id;
						return (
							<li key={seat.id} className="recruit-slot">
								<SeatCard
									seat={seat}
									state={state}
									content={content}
									dispatch={dispatch}
									choosing={choosing}
									expanded={expanded}
									compact={!teamFull}
									onChoose={() => toggleSeat(seat.id)}
								/>
								{expanded && (
									<SeatOffers
										seat={seat}
										offers={nextOffers[seat.id]}
										perSecond={perSecond}
										state={state}
										content={content}
										dispatch={dispatch}
										onSign={(offer) => sign(seat.id, { type: 'signRecruit', seat: seat.id, offer })}
									/>
								)}
							</li>
						);
					})}
				</ul>
				{state.permanent.coachUnlocked && unsigned.length > 0 && (
					<div className="recruit-sign-all">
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
