import {
	TICKS_PER_SECOND,
	type Aim,
	type Command,
	type GameEvent,
	type GameState,
} from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { distanceTo, payPerShot, Shooter, shotsPerSecond } from './aim.ts';
import { PLAYERS } from './players.ts';

const { skill } = PLAYERS.typical;
const withRange = (state: GameState, range: Partial<GameState['session']['range']>): GameState => ({
	...state,
	session: { ...state.session, range: { ...state.session.range, ...range } },
});
/** Two targets, and no upgrade to hold to fire. */
const clicking = withRange(samples.start, {
	targets: samples.aiming.session.range.targets,
});

/** In ticks. The stand-in for the rules fires a held shot this often. */
const HELD_SHOT = 5;

/**
 * Lets a shooter play for some time, and returns what they sent. The targets never change, and a held
 * shot shows up as another `shoot`.
 */
function watch(start: GameState, seconds: number, player = skill, seed = 'test'): Command[] {
	const shooter = new Shooter(player, seed);
	const sent: Command[] = [];
	let state = start;
	let events: GameEvent[] = [];
	let heldTicks = 0;
	const shoot = (aim: Aim) => {
		events.push({ type: 'shotMissed', aim });
		heldTicks = 0;
	};
	for (let tick = 0; tick < seconds * TICKS_PER_SECOND; tick++) {
		const { heldAim } = state.session.range;
		if (heldAim && ++heldTicks === HELD_SHOT) {
			sent.push({ type: 'shoot', aim: heldAim });
			shoot(heldAim);
		}
		const seen = events;
		events = [];
		shooter.act(state, content, seen, (command) => {
			sent.push(command);
			if (command.type === 'shoot') shoot(command.aim);
			if (command.type === 'holdFire') state = withRange(state, { heldAim: command.aim });
			return true;
		});
	}
	return sent;
}

function shotsOf(commands: readonly Command[]) {
	const aims = commands.flatMap((command) => (command.type === 'shoot' ? [command.aim] : []));
	const { targets } = clicking.session.range;
	const isAt = (aim: Aim, x: number, y: number) => 'x' in aim && aim.x === x && aim.y === y;
	const count = (test: (aim: Aim) => boolean) => aims.filter(test).length;
	return {
		all: aims.length,
		heads: count((aim) =>
			targets.some(({ head }) => head && isAt(aim, head.center.x, head.center.y)),
		),
		bodies: count((aim) => targets.some(({ body }) => isAt(aim, body.x, body.y))),
		misses: count((aim) => 'x' in aim && targets.every((target) => distanceTo(target, aim) > 5)),
	};
}

describe('Shooter', () => {
	it.each(Object.entries(PLAYERS))('aims with the skill of the %s player', (_, { skill }) => {
		const seconds = 5000;
		const shots = shotsOf(watch(clicking, seconds, skill));
		const hits = shots.heads + shots.bodies;
		expect(shots.all / seconds / (skill.shotsPerSecond * skill.attention)).toBeCloseTo(1, 1);
		expect(hits / shots.all).toBeCloseTo(skill.accuracy, 1);
		expect(shots.heads / hits).toBeCloseTo(skill.headshots, 1);
		expect(hits + shots.misses).toBe(shots.all);
	});

	it('shoots at the target that stays longest', () => {
		const sure = { ...skill, accuracy: 1, headshots: 0 };
		expect(watch(clicking, 1, sure)[0]).toEqual({ type: 'shoot', aim: { x: 40, y: 60 } });
	});

	it('holds to fire and moves on after every shot', () => {
		const seconds = 1000;
		const commands = watch(samples.aiming, seconds);
		const shots = shotsOf(commands);
		const perSecond = TICKS_PER_SECOND / HELD_SHOT;
		expect(shots.all / seconds / (perSecond * skill.attention)).toBeCloseTo(1, 1);
		expect((shots.heads + shots.bodies) / shots.all).toBeCloseTo(skill.accuracy, 1);
		expect(commands).toContainEqual({ type: 'holdFire', aim: null });
	});

	it.each([
		['beginner', 1.5],
		['expert', 2.5],
	] as const)('lets the %s player click %d times per second instead of holding', (name, rate) => {
		const { skill } = PLAYERS[name];
		const seconds = 1000;
		const commands = watch(samples.aiming, seconds, skill);
		expect(shotsPerSecond(samples.aiming, content, skill)).toBeCloseTo(rate);
		expect(commands.every(({ type }) => type === 'shoot')).toBe(true);
		expect(commands.length / seconds / (rate * skill.attention)).toBeCloseTo(1, 1);
	});

	it('repeats exactly with the same seed', () => {
		expect(watch(clicking, 60)).toEqual(watch(clicking, 60));
		expect(watch(clicking, 60)).not.toEqual(watch(clicking, 60, skill, 'other'));
	});

	it('waits for targets, and reloads an empty magazine once', () => {
		expect(watch(samples.start, 10)).toEqual([]);
		expect(watch(withRange(clicking, { ammo: 0 }), 0.1)).toEqual([{ type: 'reload' }]);
		expect(watch(withRange(clicking, { ammo: 0, reloadTicksLeft: 5 }), 10)).toEqual([]);
	});

	it('tries again when a shot is refused', () => {
		const shooter = new Shooter(skill, 'test');
		const sent: Command[] = [];
		for (let tick = 0; tick < 3; tick++) {
			shooter.act(clicking, content, [], (command) => sent.push(command) < 0);
		}
		expect(sent).toHaveLength(3);
		expect(new Set(sent.map((command) => JSON.stringify(command))).size).toBe(1);
	});
});

it('expects more from a shot of a better player', () => {
	const [beginner, typical, expert] = [PLAYERS.beginner, PLAYERS.typical, PLAYERS.expert].map(
		(player) => payPerShot(player.skill),
	);
	expect(beginner).toBeLessThan(typical!);
	expect(typical).toBeLessThan(expert!);
	expect(expert).toBeLessThan(2 * 1.5);
});
