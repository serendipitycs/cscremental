import { recruitName, type Seat } from '@cscremental/content';
import { formatReadyIn } from '@cscremental/format';
import {
	coachPick,
	lookInUse,
	joiningCaliber,
	rankOf,
	signingPrice,
	type Num,
	type RecruitOffer,
	type RunState,
} from '@cscremental/sim';
import { PriceButton } from '../../ui/PriceButton.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { Badge, RoleIcon } from './Badge.tsx';
import { isSlotLocked, seatHeadingId, type PartProps } from './recruit-view.ts';
import { StarButton } from './StarButton.tsx';
import { FavouriteSlot, RankItems, TraitText } from './Traits.tsx';

interface Props extends PartProps {
	readonly seat: Seat;
	readonly offers: RunState['offers'][Seat['id']];
	readonly perSecond: Num;
	/** Gets the position of the offer. */
	readonly onSign: (offer: number) => void;
}

/** The recruits to choose from for one seat. Once one is signed, the others fade. */
export function SeatOffers({ seat, offers, perSecond, onSign, ...part }: Props) {
	const { state, content } = part;
	const signed = state.run.recruits[seat.id];
	const pick =
		state.permanent.coachUnlocked && state.permanent.coachEnabled && !signed
			? coachPick(state, content, seat.id)
			: null;
	return (
		<section className="recruit-offers" aria-labelledby={seatHeadingId(seat.id)}>
			<header>
				<RoleIcon seat={seat.id} />
				<h2 id={seatHeadingId(seat.id)} tabIndex={-1}>
					{seat.name}
					{signed && (
						<span className="visually-hidden">
							: {recruitName(content, signed.aliasId, seat.id)} signed
						</span>
					)}
				</h2>
				<p className="muted">{seat.description}</p>
			</header>
			<ul>
				{offers.map((offer, index) => (
					<li
						key={offer.aliasId}
						className={signed && signed.aliasId !== offer.aliasId ? 'is-passed' : undefined}
					>
						<Offer
							{...part}
							seat={seat}
							offer={offer}
							perSecond={perSecond}
							isPick={index === pick}
							onSign={() => onSign(index)}
						/>
					</li>
				))}
			</ul>
		</section>
	);
}

interface OfferProps extends PartProps {
	readonly seat: Seat;
	readonly offer: RecruitOffer;
	readonly perSecond: Num;
	readonly isPick: boolean;
	readonly onSign: () => void;
}

function Offer({ seat, offer, perSecond, isPick, onSign, ...part }: OfferProps) {
	const { state, content } = part;
	const signed = state.run.recruits[seat.id];
	const rank = rankOf(joiningCaliber(state.run));
	return (
		<article className={isPick ? 'recruit-offer is-pick' : 'recruit-offer'}>
			<Badge
				aliasId={offer.aliasId}
				seat={seat.id}
				rank={rank}
				frame={lookInUse(state, content, 'badgeFrame')?.id ?? null}
			/>
			<div className="recruit-offer-text">
				<div className="recruit-offer-name">
					<h3>{recruitName(content, offer.aliasId, seat.id)}</h3>
					{isPick && <p className="recruit-pick">Coach&apos;s pick</p>}
				</div>
				<FavouriteSlot
					slot={offer.favouriteSlot}
					locked={isSlotLocked(state, content, offer.favouriteSlot)}
				/>
				<RankItems rank={rank} />
				<TraitText traitId={offer.traitId} content={content} />
			</div>
			<StarButton {...part} aliasId={offer.aliasId} seat={seat.id} />
			<div className="recruit-offer-sign">
				{signed ? (
					<p>{signed.aliasId === offer.aliasId ? 'Signed' : 'Passed'}</p>
				) : (
					<SignButton {...part} {...{ seat, perSecond, onSign }} aliasId={offer.aliasId} />
				)}
			</div>
		</article>
	);
}

interface SignProps extends PartProps {
	readonly seat: Seat;
	readonly aliasId: string;
	readonly perSecond: Num;
	readonly onSign: () => void;
}

function SignButton(props: SignProps) {
	const { state, content, seat, aliasId, perSecond, onSign } = props;
	const { amount } = useFormat();
	const { money } = state.run;
	const price = signingPrice(state, content, seat.id);
	const action = `Sign ${recruitName(content, aliasId, seat.id)}`;
	if (price.lte(0)) {
		return (
			<button type="button" aria-label={action} onClick={onSign}>
				Sign
			</button>
		);
	}
	const canPay = money.gte(price);
	const readyIn = formatReadyIn({ price, money, perSecond });
	return (
		<PriceButton
			action={action}
			price={amount(price)}
			note={canPay ? 'Sign' : (readyIn ?? 'Not enough cash')}
			disabled={!canPay}
			onClick={onSign}
		/>
	);
}
