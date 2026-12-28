import type { AimUpgrade, Content } from '@cscremental/content';
import {
	aimUpgradePrice,
	canAscend,
	cupBlocker,
	isSeatOpen,
	isShooting,
	nextCup,
	signingPrice,
	type GameState,
	type NextCup,
	type Num,
	type SeatId,
} from '@cscremental/sim';

/** The one thing to do next. The screen always shows exactly one. */
export type Goal =
	/** `waiting` means the cup stands still until the player shoots. */
	| { readonly kind: 'winCup'; readonly cup: NextCup; readonly waiting: boolean }
	| { readonly kind: 'signRecruit'; readonly seats: readonly SeatId[]; readonly price: Num }
	| {
			readonly kind: 'openSeat';
			readonly seat: SeatId;
			readonly upgrade: AimUpgrade;
			readonly price: Num;
	  }
	| { readonly kind: 'enterCup'; readonly cup: NextCup }
	| { readonly kind: 'ascend' }
	/** The next cup needs recruits, and nothing the player can do here opens a seat for them. */
	| { readonly kind: 'none' };

export function nextGoal(state: GameState, content: Content): Goal {
	const { run, permanent } = state;
	// The endless circuits go on from here, but the first ascension opens the rest of the game.
	if (permanent.ascensions === 0 && canAscend(state, content)) return { kind: 'ascend' };

	const cup = nextCup(state, content);
	if (cup && run.activeCup) {
		return { kind: 'winCup', cup, waiting: cup.needsPlayer && !isShooting(state) };
	}

	const emptySeats = [...content.seats.keys()].filter((seat) => run.recruits[seat] === null);
	const openSeats = emptySeats.filter((seat) => isSeatOpen(state, content, seat));
	const [firstOpen] = openSeats;
	if (firstOpen) {
		return {
			kind: 'signRecruit',
			seats: openSeats,
			price: signingPrice(state, content, firstOpen),
		};
	}

	if (cup && cupBlocker(state, content) !== 'locked') return { kind: 'enterCup', cup };

	for (const seat of emptySeats) {
		const opensAfter = content.seats.get(seat)?.opensAfter;
		if (opensAfter?.kind !== 'aimUpgrade') continue;
		const upgrade = content.aimUpgrades.get(opensAfter.aimUpgradeId);
		if (upgrade) {
			return { kind: 'openSeat', seat, upgrade, price: aimUpgradePrice(state, upgrade) };
		}
	}

	return canAscend(state, content) ? { kind: 'ascend' } : { kind: 'none' };
}

export function recruitCount({ run }: GameState): number {
	return Object.values(run.recruits).filter((recruit) => recruit !== null).length;
}
