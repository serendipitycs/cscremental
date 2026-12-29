import type { Content } from '@cscremental/content';
import {
	advance,
	applyCommand,
	createGameState,
	hasTreeUnlock,
	TICKS_PER_SECOND,
	type Command,
	type GameEvent,
	type GameState,
} from '@cscremental/sim';
import { Shooter, type Send } from './aim.ts';
import {
	type Attempt,
	bestOption,
	caseToBuy,
	enterableCupFee,
	expectedIncome,
	listOptions,
} from './buy.ts';
import type { AimSkill, Player } from './players.ts';

/**
 * Somebody who plays the game, one second at a time. They shoot, buy, open cases and change sides, but
 * whoever calls this decides when a run ends and what Renown is spent on.
 */
export class Person {
	/** Seconds played so far. */
	second = 0;
	/** Commands they needed but the rules don't have yet. */
	readonly notBuilt = new Set<Command['type']>();
	readonly #content: Content;
	readonly #player: Player;
	readonly #shooter: Shooter;
	readonly #onEvents: (events: readonly GameEvent[]) => void;
	#state: GameState;
	/** What happened since the shooter last looked. */
	#unseen: GameEvent[] = [];

	/** `onEvents` hears everything right after it happened. */
	constructor(
		content: Content,
		player: Player,
		seed: string,
		onEvents: (events: readonly GameEvent[]) => void,
	) {
		this.#content = content;
		this.#player = player;
		this.#shooter = new Shooter(player.skill, seed);
		this.#onEvents = onEvents;
		this.#state = createGameState(seed);
	}

	get state(): GameState {
		return this.#state;
	}

	/** Whether they shoot during the next second. */
	get isAiming(): boolean {
		const { stopsAiming } = this.#player;
		if (stopsAiming === 'never') return true;
		if (stopsAiming === 'fullTeam') return !this.#state.permanent.subOutUnlocked;
		return this.second / 60 < stopsAiming;
	}

	playSecond(): void {
		const { isAiming } = this;
		this.second++;
		if (isAiming) {
			for (let tick = 0; tick < TICKS_PER_SECOND; tick++) this.#aimForOneTick();
		} else {
			this.#pass(TICKS_PER_SECOND);
			this.#unseen = [];
		}

		this.#openCases(isAiming);
		this.#takeSide(isAiming);
		// The Coach starts off. These players turn him on once he joins, as someone who wants him to work.
		if (this.#state.permanent.coachUnlocked && !this.#state.permanent.coachEnabled) {
			this.send({ type: 'setCoachEnabled', enabled: true });
		}
		// In later runs the Coach is there from the start and buys by the same rules, so only signing is
		// left. Doing it twice would take almost twice as long to simulate.
		if (this.#state.permanent.ascensions > 0) {
			if (isAiming) this.send({ type: 'signCoachPicks' });
		} else if (isAiming || !this.#state.permanent.coachUnlocked) {
			this.#buyAll(isAiming ? this.#player.skill : null);
			const loot = caseToBuy(this.#state, this.#content);
			if (loot && loot.price.lte(this.#state.run.money)) this.send(loot.command);
		}
	}

	/** Returns false when the rules refuse it. */
	readonly send: Send = (command) => {
		const result = this.#attempt(this.#state, command);
		if (!result.ok) return false;
		this.#state = result.state;
		this.#hear(result.events);
		return true;
	};

	readonly #attempt: Attempt = (from, command) => {
		const result = applyCommand(from, this.#content, command);
		if (!result.ok && result.reason === 'not-built') this.notBuilt.add(command.type);
		return result;
	};

	#aimForOneTick(): void {
		if (this.#player.alwaysFullFocus) this.#fillFocus();
		this.#pass(1);
		const seen = this.#unseen;
		this.#unseen = [];
		this.#shooter.act(this.#state, this.#content, seen, this.send);
	}

	/** The bar isn't saved, so nothing else changes. */
	#fillFocus(): void {
		const { session } = this.#state;
		this.#state = {
			...this.#state,
			session: { ...session, range: { ...session.range, focus: 1 } },
		};
	}

	#pass(ticks: number): void {
		const result = advance(this.#state, this.#content, ticks);
		this.#state = result.state;
		this.#hear(result.events);
	}

	#hear(events: readonly GameEvent[]): void {
		this.#unseen.push(...events);
		this.#onEvents(events);
	}

	/**
	 * Opening is up to the player, also for someone who stopped aiming. One case a second, or all of them
	 * once the tree allows it. Whoever leaves the game alone lets the Coach open them between runs.
	 */
	#openCases(isAiming: boolean): void {
		const has = (unlock: 'automaticAscending' | 'bulkOpening') =>
			hasTreeUnlock(this.#state, this.#content, unlock);
		if (!isAiming && has('automaticAscending')) return;
		const { unopenedCases } = this.#state.permanent;
		const waiting = Object.entries(unopenedCases).find(([, count]) => count > 0);
		if (!waiting) return;
		const count = has('bulkOpening') ? waiting[1] : 1;
		this.send({ type: 'openCases', caseId: waiting[0], count });
	}

	/** Subs in to aim, and out to leave. */
	#takeSide(isAiming: boolean): void {
		const { run, permanent, session } = this.#state;
		if (!isAiming && session.range.heldAim) this.send({ type: 'holdFire', aim: null });
		if (!permanent.subOutUnlocked || run.player.isIn === isAiming) return;
		this.send(isAiming ? { type: 'subIn', seat: run.player.seat } : { type: 'subOut' });
	}

	/** Buys until the best choice is something to save up for. */
	#buyAll(skill: AimSkill | null): void {
		for (;;) {
			const state = this.#state;
			const { money } = state.run;
			const cupFee = enterableCupFee(state, this.#content);
			if (cupFee?.lte(money) && this.send({ type: 'enterCup' })) continue;
			const income = expectedIncome(state, this.#content, skill);
			const options = listOptions(state, this.#content, skill, this.#attempt);
			const best = bestOption(options, { money, income, cupFee });
			if (!best || best.price.gt(money) || !this.send(best.command)) return;
		}
	}
}
