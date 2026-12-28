import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands.ts';
import { content } from './content.fixture.ts';
import { incomePerSecond } from './income.ts';
import { samples } from './samples.fixture.ts';
import type { GameState } from './state.ts';
import { advance } from './tick.ts';

describe('advance', () => {
	const start: GameState = samples.twoRecruits;

	it('pays the income of the team per second', () => {
		const { run } = advance(start, content, 20).state;
		expect(run.tick).toBe(start.run.tick + 20);
		const earned = run.money.sub(start.run.money).toNumber();
		expect(earned / incomePerSecond(start, content).team.toNumber()).toBeCloseTo(2);
	});

	it('gives the same result however the ticks are split', () => {
		let stepped = start;
		for (let tick = 0; tick < 1000; tick++) stepped = advance(stepped, content, 1).state;
		expect(stepped).toEqual(advance(start, content, 1000).state);
	});

	it('counts idle time until the next command that does something', () => {
		const idle = advance(start, content, 30).state;
		expect(idle.session.idleTicks).toBe(30);
		const refused = applyCommand(idle, content, {
			type: 'openCases',
			caseId: 'ghost',
			count: 1,
		});
		expect(refused).toEqual({ ok: false, reason: 'unknown-id' });
		const acted = applyCommand(idle, content, { type: 'shoot', aim: { x: 0, y: 0 } });
		expect(acted).toMatchObject({ ok: true, state: { session: { idleTicks: 0 } } });
	});

	it('rejects partial and negative ticks', () => {
		expect(() => advance(start, content, 0.5)).toThrow(RangeError);
		expect(() => advance(start, content, -1)).toThrow(RangeError);
	});
});
