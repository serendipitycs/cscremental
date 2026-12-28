import { recruitName, type Seat } from '@cscremental/content';
import { isSeatOpen, lookInUse, rankOf, signingPrice, type Recruit } from '@cscremental/sim';
import { Meter } from '../../ui/Meter.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { Badge, RoleIcon } from './Badge.tsx';
import {
	howToOpen,
	isSlotLocked,
	rankProgress,
	seatHeadingId,
	type PartProps,
} from './recruit-view.ts';
import { StarButton } from './StarButton.tsx';
import { FavouriteSlot, RankItems, TraitText } from './Traits.tsx';

type Props = PartProps & { readonly seat: Seat };

/** One seat of the team: its recruit, the player, or how to open it. */
export function SeatCard(props: Props) {
	const recruit = props.state.run.recruits[props.seat.id];
	return recruit ? <RecruitCard {...props} recruit={recruit} /> : <EmptySeat {...props} />;
}

function RecruitCard({ seat, recruit, ...part }: Props & { readonly recruit: Recruit }) {
	const { state, content, dispatch } = part;
	const { player } = state.run;
	const rank = rankOf(recruit.caliber);
	const isBenched = player.isIn && player.seat === seat.id;
	const subIn = () => {
		if (!dispatch({ type: 'subIn', seat: seat.id }).ok) return;
		// The button is about to disappear, and the focus with it.
		document.getElementById(seatHeadingId(seat.id))?.focus({ preventScroll: true });
	};
	const { value, text } = rankProgress(state, content, seat.id, recruit);
	return (
		<article className={isBenched ? 'recruit-card is-benched' : 'recruit-card'}>
			<Badge
				aliasId={recruit.aliasId}
				seat={seat.id}
				rank={rank}
				frame={lookInUse(state, content, 'badgeFrame')?.id ?? null}
			/>
			<div className="recruit-who">
				<p className="label">{seat.name}</p>
				<h3 id={seatHeadingId(seat.id)} tabIndex={-1}>
					{recruitName(content, recruit.aliasId, seat.id)}
				</h3>
				<p>
					{rank.name} <span className="muted number">{Math.floor(recruit.caliber)}</span>
				</p>
				<RankItems rank={rank} />
			</div>
			<StarButton {...part} aliasId={recruit.aliasId} seat={seat.id} />
			<div className="recruit-caliber">
				<Meter label="Caliber" value={value} text={text} tone="team" />
			</div>
			<div className="recruit-details">
				<FavouriteSlot
					slot={recruit.favouriteSlot}
					locked={isSlotLocked(state, content, recruit.favouriteSlot)}
				/>
				<TraitText traitId={recruit.traitId} content={content} />
			</div>
			{state.permanent.subOutUnlocked && (
				<div className="recruit-seat-action">
					{isBenched ? (
						<p>
							<strong>You play here.</strong>{' '}
							<span className="muted">The bench gains Caliber too.</span>
						</p>
					) : (
						<button type="button" onClick={subIn}>
							Play {seat.name}
						</button>
					)}
				</div>
			)}
		</article>
	);
}

function EmptySeat({ seat, state, content }: Props) {
	const { amount } = useFormat();
	const { player } = state.run;
	const isPlayer = player.isIn && player.seat === seat.id;
	const isOpen = isSeatOpen(state, content, seat.id);
	const price = signingPrice(state, content, seat.id);
	return (
		<article className={isPlayer ? 'recruit-card is-player' : 'recruit-card is-empty'}>
			<span className="recruit-empty-badge">
				<RoleIcon seat={seat.id} />
			</span>
			<div className="recruit-who">
				<p className="label">{seat.name}</p>
				<h3>{isPlayer ? 'You' : isOpen ? 'Open seat' : 'Locked'}</h3>
			</div>
			<p className="recruit-details muted">
				{isOpen
					? 'Recruits are on their way.'
					: `${howToOpen(seat, content)} to choose a recruit. Signing costs ${amount(price)}.`}
			</p>
		</article>
	);
}
