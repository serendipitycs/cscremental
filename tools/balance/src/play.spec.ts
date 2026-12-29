import { loadContent } from '@cscremental/content/node';
import {
	advance,
	applyCommand,
	num,
	TICKS_PER_SECOND,
	type Command,
	type GameEvent,
	type GameState,
} from '@cscremental/sim';
import type * as Sim from '@cscremental/sim';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { play } from './play.ts';
import { PLAYERS, type Player } from './players.ts';
import { formatPlay } from './report.ts';

vi.mock('@cscremental/sim', async (importOriginal) => {
	const sim = await importOriginal<typeof Sim>();
	return { ...sim, advance: vi.fn(sim.advance), applyCommand: vi.fn(sim.applyCommand) };
});

afterEach(() => {
	vi.mocked(advance).mockReset();
	vi.mocked(applyCommand).mockReset();
});

const MINUTE = 60 * TICKS_PER_SECOND;
const { targets } = samples.aiming.session.range;

/** Replaces the rules with a script: the team is full after minute 1, and the run ends at minute 3. */
function playScript(player: Player) {
	const sent: { minute: number; command: Command }[] = [];
	let tick = 0;

	vi.mocked(advance).mockImplementation((state, _, ticks) => {
		const before = tick;
		tick += ticks;
		const passes = (minute: number) => before < minute * MINUTE && tick >= minute * MINUTE;
		const events: GameEvent[] = [];
		const isFull = tick >= MINUTE;
		if (passes(1)) events.push({ type: 'firstTeamCompleted' });
		if (passes(3)) events.push({ type: 'ascended', previousRun: state.run, renown: num(10) });
		const next: GameState = {
			...state,
			permanent: { ...state.permanent, subOutUnlocked: isFull, coachUnlocked: isFull },
			session: { ...state.session, range: { ...state.session.range, targets } },
		};
		return { state: next, events };
	});
	vi.mocked(applyCommand).mockImplementation((state, _, command) => {
		sent.push({ minute: tick / MINUTE, command });
		if (command.type === 'subOut') {
			const run = { ...state.run, player: { ...state.run.player, isIn: false } };
			return { ok: true, state: { ...state, run }, events: [] };
		}
		return command.type === 'shoot'
			? { ok: true, state, events: [{ type: 'shotMissed', aim: command.aim }] }
			: { ok: false, reason: 'not-built' };
	});

	const report = play(sampleContent, player, { minutes: 10, seed: 'test' });
	const typesAfterMinute1 = new Set(
		sent.filter(({ minute }) => minute > 1).map(({ command }) => command.type),
	);
	return { report, sent, typesAfterMinute1 };
}

describe('play', () => {
	it('reports when the team was full and when the run ended', () => {
		const { report } = playScript(PLAYERS.typical);
		expect(report).toMatchObject({ teamCompletedAt: 1, ascendedAt: 3 });
		expect(report.samples.map(({ minute }) => minute)).toEqual([1, 2, 3]);
		expect(report.longestWait).toEqual({ from: 0, to: 3 });
	});

	it('stops shooting once the idle player steps away, and keeps buying', () => {
		const { sent, typesAfterMinute1 } = playScript(PLAYERS.idle);
		expect(sent.some(({ command }) => command.type === 'shoot')).toBe(true);
		expect(typesAfterMinute1.has('shoot')).toBe(false);
		expect(typesAfterMinute1.has('subOut')).toBe(true);
		expect(typesAfterMinute1.has('setCoachEnabled')).toBe(false);
		expect(sent.filter(({ command }) => command.type === 'subOut')).toHaveLength(1);
	});

	it('keeps shooting as an active player', () => {
		expect(playScript(PLAYERS.typical).typesAfterMinute1).toContain('shoot');
	});

	it('lets a player stop at a minute', () => {
		const { sent } = playScript({ ...PLAYERS.typical, stopsAiming: 2 });
		const shots = sent.filter(({ command }) => command.type === 'shoot');
		expect(shots.at(-1)?.minute).toBeGreaterThan(1.9);
		expect(shots.at(-1)?.minute).toBeLessThanOrEqual(2);
	});

	it('plays on and lists the commands whose rules are missing', () => {
		vi.mocked(advance).mockImplementation((state) => ({ state, events: [] }));
		vi.mocked(applyCommand).mockReturnValue({ ok: false, reason: 'not-built' });
		const options = { minutes: 2, seed: 'test' };
		const report = play(sampleContent, PLAYERS.typical, options);
		expect(report).toMatchObject({ ascendedAt: null, longestWait: { from: 0, to: 2 } });
		expect(report.notBuilt).toEqual(['buyAimUpgrade']);
	});

	it('plays the real rules and content, and repeats exactly', () => {
		const content = loadContent();
		const options = { minutes: 3, seed: 'test' };
		for (const [name, player] of Object.entries(PLAYERS)) {
			const report = play(content, player, options);
			expect(report.samples).toHaveLength(3);
			expect(formatPlay(report, name, options)).toContain('First ascension: never');
		}
		expect(play(content, PLAYERS.typical, options)).toEqual(
			play(content, PLAYERS.typical, options),
		);
	});
});
