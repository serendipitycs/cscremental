import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands.ts';
import { content } from './content.fixture.ts';
import { num } from './num.ts';
import { createGameState, type GameState } from './state.ts';
import { advance } from './tick.ts';

describe('advance', () => {
	const base = createGameState('seed');
	const start: GameState = {
		...base,
		run: { ...base.run, money: num(99), upgradeLevels: { passive: 1 } },
	};

	it('earns passive income per second', () => {
		const { run } = advance(start, content, 20).state;
		expect(run.tick).toBe(20);
		expect(run.money.toNumber()).toBeCloseTo(101);
	});

	it('gives the same result however the ticks are split', () => {
		let stepped = start;
		for (let tick = 0; tick < 1000; tick++) stepped = advance(stepped, content, 1).state;
		expect(stepped).toEqual(advance(start, content, 1000).state);
	});

	it('counts idle time until the next command that does something', () => {
		const idle = advance(start, content, 30).state;
		expect(idle.session.idleTicks).toBe(30);
		const refused = applyCommand(idle, content, { type: 'openCase', caseId: 'ghost' });
		expect(refused).toEqual({ ok: false, reason: 'unknown-id' });
		const acted = applyCommand(idle, content, { type: 'manualAction' });
		expect(acted).toMatchObject({ ok: true, state: { session: { idleTicks: 0 } } });
	});

	it('rejects partial and negative ticks', () => {
		expect(() => advance(start, content, 0.5)).toThrow(RangeError);
		expect(() => advance(start, content, -1)).toThrow(RangeError);
	});
});
