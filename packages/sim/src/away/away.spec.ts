import { describe, expect, it } from 'vitest';
import { buildContent } from '@cscremental/content';
import { applyCommand } from '../commands.ts';
import { contentFiles } from '../content.fixture.ts';
import { teamIncome } from '../income.ts';
import { sampleContent, samples } from '../samples.fixture.ts';
import { createGameState, type GameState } from '../state.ts';
import { dayNumber } from './calendar.ts';

const HOUR = 60 * 60;
const TODAY = '2026-12-27';
const DAY_SEEN = { type: 'daySeen', previousDay: null, day: TODAY };

function comeBack(seconds: number, state: GameState = samples.fullTeam, content = sampleContent) {
	const result = applyCommand(state, content, { type: 'returnFromAway', seconds, today: TODAY });
	if (!result.ok) throw new Error(result.reason);
	return {
		state: result.state,
		events: result.events,
		gained: result.state.run.money.sub(state.run.money).toNumber(),
	};
}

const perSecond = teamIncome(samples.fullTeam, sampleContent).toNumber();

describe('closed-game income', () => {
	it('pays half the team income', () => {
		const { gained, events } = comeBack(HOUR);
		expect(gained / (perSecond * HOUR)).toBeCloseTo(0.5);
		expect(events).toMatchObject([
			DAY_SEEN,
			{ type: 'awayIncomePaid', awaySeconds: HOUR, seconds: HOUR },
		]);
	});

	it('stops after two hours', () => {
		const { gained, events } = comeBack(9 * HOUR);
		expect(gained / (perSecond * 2 * HOUR)).toBeCloseTo(0.5);
		expect(events).toMatchObject([DAY_SEEN, { awaySeconds: 9 * HOUR, seconds: 2 * HOUR }]);
	});

	it.each([0, -1, -9 * HOUR])('pays nothing for %s seconds', (seconds) => {
		expect(comeBack(seconds)).toMatchObject({ gained: 0, events: [DAY_SEEN] });
	});

	it('pays nothing without a team', () => {
		const { state, events } = comeBack(HOUR, createGameState('seed'));
		expect(state.run.money.eq(0)).toBe(true);
		expect(events).toEqual([DAY_SEEN]);
	});

	it('counts the tree in both the share and the limit', () => {
		const node = {
			name: 'Night',
			description: 'Test',
			branch: 'business',
			requires: [],
			cost: '1',
		};
		const content = buildContent({
			...contentFiles,
			'tree/longer.json': {
				...node,
				id: 'longer',
				modifiers: [{ stat: 'awayHours', op: 'add', value: '6' }],
			},
			'tree/more.json': {
				...node,
				id: 'more',
				modifiers: [{ stat: 'awayIncome', op: 'multiply', value: '1.2' }],
			},
		});
		const { permanent } = samples.fullTeam;
		const state = {
			...samples.fullTeam,
			permanent: { ...permanent, treeLevels: { longer: 1, more: 1 } },
		};
		const { gained, events } = comeBack(9 * HOUR, state, content);
		expect(events).toMatchObject([DAY_SEEN, { seconds: 8 * HOUR }]);
		expect(gained / (perSecond * 8 * HOUR)).toBeCloseTo(0.6);
	});
});

describe('the latest day seen', () => {
	it.each([
		['the first day', null, TODAY],
		['a later day', '2026-12-20', TODAY],
		['the same day', TODAY, TODAY],
		['a clock set back by a day', '2026-12-28', '2026-12-28'],
		['a clock set back by more, which starts again from today', '2026-12-29', TODAY],
		['a clock that was years ahead', '2031-01-01', TODAY],
	])('handles %s', (_, latestDay, expected) => {
		const { permanent } = samples.fullTeam;
		const { state, events } = comeBack(0, {
			...samples.fullTeam,
			permanent: { ...permanent, latestDay },
		});
		expect(state.permanent.latestDay).toBe(expected);
		expect(events).toEqual([{ type: 'daySeen', previousDay: latestDay, day: expected }]);
	});

	it('numbers every calendar day in a row, also across leap years', () => {
		const first = Date.UTC(1999, 0, 1);
		const numbers = Array.from({ length: 366 * 6 }, (_, index) =>
			dayNumber(new Date(first + index * 24 * HOUR * 1000).toISOString().slice(0, 10)),
		);
		expect(numbers).toEqual(numbers.map((_, index) => numbers[0]! + index));
	});
});
