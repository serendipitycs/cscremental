import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { teamIncome } from '../income.ts';
import { samples } from '../samples.fixture.ts';
import { deserializeGame, serializeGame } from '@cscremental/save';
import {
	createGameState,
	SEATS,
	type GameState,
	type PermanentState,
	type RunState,
} from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { isUnlockOpen } from '../unlocks/index.ts';
import { coachSquadJob, squadCaseCount, squadIncomeMultiplier, squadRankIndex } from './index.ts';

function change(
	state: GameState,
	run: Partial<RunState> = {},
	permanent: Partial<PermanentState> = {},
): GameState {
	return {
		...state,
		run: { ...state.run, ...run },
		permanent: { ...state.permanent, ...permanent },
	};
}

function mustApply(state: GameState, command: Command) {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result;
}

function refusal(state: GameState, command: Command) {
	const result = applyCommand(state, content, command);
	return result.ok ? null : result.reason;
}

const laterTeam = change(
	samples.newTeam,
	{},
	{ ...samples.newTeam.permanent, bestCircuit: 10, ascensions: 3 },
);

describe('unlocks', () => {
	it('opens the second squad at best circuit 10 and lists the later gates', () => {
		expect(isUnlockOpen(samples.fullTeam, 'secondSquad')).toBe(false);
		expect(isUnlockOpen(laterTeam, 'secondSquad')).toBe(true);
		expect(isUnlockOpen(laterTeam, 'mapPool')).toBe(false);
	});
});

describe('forming the squad', () => {
	it('takes five unsigned recruits once the team is signed', () => {
		const { state, events } = mustApply(laterTeam, { type: 'signCoachPicks' });
		expect(state.run.squad?.recruits).toHaveLength(5);
		expect(new Set(state.run.squad?.recruits.map(({ aliasId }) => aliasId)).size).toBe(5);
		const signed = new Set(SEATS.map((seat) => state.run.recruits[seat]?.aliasId));
		for (const recruit of state.run.squad?.recruits ?? []) {
			expect(signed.has(recruit.aliasId)).toBe(false);
		}
		expect(SEATS.every((seat) => state.run.offers[seat].length === 0)).toBe(true);
		expect(events.some(({ type }) => type === 'squadFormed')).toBe(true);
	});

	it('stays closed before circuit 10, even with a full team', () => {
		const closed = change(samples.newTeam, {}, { bestCircuit: 9 });
		const { state } = mustApply(closed, { type: 'signCoachPicks' });
		expect(state.run.squad).toBeNull();
	});

	it('forms on a loaded save that already reached circuit 10', () => {
		const loaded = change(samples.lateGame, { squad: null, cupsWon: 0 });
		const { state } = advance(loaded, content, 1);
		expect(state.run.squad?.recruits).toHaveLength(5);
	});

	it('lets the Coach pick prize money or scouting without any input', () => {
		const signed = mustApply(laterTeam, { type: 'signCoachPicks' }).state;
		expect(signed.run.squad?.job).toBe(coachSquadJob(signed, content));
		const quiet = advance(signed, content, 10 * TICKS_PER_SECOND).state;
		expect(quiet.run.squad).toEqual(signed.run.squad);
	});
});

describe('jobs', () => {
	it('can change only at the start of a run', () => {
		const start = samples.secondSquad;
		expect(mustApply(start, { type: 'setSquadJob', job: 'scouting' }).state.run.squad?.job).toBe(
			'scouting',
		);
		const later = change(start, { cupsWon: 1 });
		expect(refusal(later, { type: 'setSquadJob', job: 'scouting' })).toBe('unavailable');
	});

	it('raises team income on prize money, from unused copies', () => {
		const start = samples.secondSquad;
		const withSquad = teamIncome(start, content);
		const without = teamIncome(
			change(start, { squad: { ...start.run.squad!, job: 'scouting' } }),
			content,
		);
		expect(withSquad.gt(without)).toBe(true);
		expect(squadIncomeMultiplier(start, content).gt(1)).toBe(true);
		expect(squadRankIndex(start, content)).toBeGreaterThanOrEqual(0);
	});

	it('gives scouting cases after the first cup, and not again on load', () => {
		const start = mustApply(samples.secondSquad, { type: 'setSquadJob', job: 'scouting' }).state;
		const ready = change(start, { money: start.run.money.add('1e20') });
		const entered = mustApply(ready, { type: 'enterCup' }).state;
		const before = Object.values(entered.permanent.unopenedCases).reduce(
			(sum, count) => sum + count,
			0,
		);
		const won = advance(entered, content, 10_000);
		expect(won.state.run.cupsWon).toBeGreaterThan(0);
		expect(won.events.filter(({ type }) => type === 'squadScouted')).toEqual([
			{ type: 'squadScouted', count: squadCaseCount(won.state, content) },
		]);
		const cases = Object.values(won.state.permanent.unopenedCases).reduce(
			(sum, count) => sum + count,
			0,
		);
		expect(cases).toBeGreaterThanOrEqual(before + squadCaseCount(won.state, content));

		const saved = deserializeGame(serializeGame(won.state, 0)).state;
		const again = advance({ ...saved, session: won.state.session }, content, 1);
		const after = Object.values(again.state.permanent.unopenedCases).reduce(
			(sum, count) => sum + count,
			0,
		);
		expect(again.events.some(({ type }) => type === 'squadScouted')).toBe(false);
		expect(after).toBe(cases);
	});
});

describe('saving', () => {
	it('keeps five squad recruits and refuses a sixth', () => {
		const start = samples.secondSquad;
		const loaded = deserializeGame(serializeGame(start, 0)).state;
		expect(loaded.run.squad?.recruits).toHaveLength(5);
		const six = {
			...start,
			run: {
				...start.run,
				squad: {
					job: 'scouting' as const,
					recruits: [...start.run.squad!.recruits, start.run.squad!.recruits[0]!],
				},
			},
		};
		expect(() => deserializeGame(serializeGame(six, 0))).toThrow();
	});
});

describe('the preferred job', () => {
	it('is kept, and the Coach follows it', () => {
		const preferred = mustApply(laterTeam, { type: 'preferSquadJob', job: 'scouting' }).state;
		const signed = mustApply(preferred, { type: 'signCoachPicks' }).state;
		expect(signed.permanent.squadJob).toBe('scouting');
		expect(signed.run.squad?.job).toBe('scouting');
	});
});

it('does not need aiming to raise income', () => {
	const start = change(samples.secondSquad, { player: { seat: 'leader', isIn: false } });
	expect(teamIncome(start, content).gt(0)).toBe(true);
	expect(createGameState('x').run.squad).toBeNull();
});
