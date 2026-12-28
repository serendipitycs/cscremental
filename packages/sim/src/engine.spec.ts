import { describe, expect, it } from 'vitest';
import { content } from './content.fixture.ts';
import { createEngine } from './engine.ts';
import type { FeatureRules } from './rules.ts';
import { createGameState } from './state.ts';

describe('deliver', () => {
	it('tells every feature about each event once, and about events caused by others', () => {
		const heard: string[] = [];
		const listener = (name: string, reacts: boolean): FeatureRules<never> => ({
			commands: {},
			onEvent: (state, event, { emit }) => {
				heard.push(`${name}: ${event.type}`);
				if (reacts && event.type === 'cupWon') {
					emit({ type: 'circuitWon', circuit: 1, isNewBest: true, newCircuits: 1 });
				}
				return { ...state, run: { ...state.run, tick: state.run.tick + 1 } };
			},
		});
		const engine = createEngine(content, [listener('first', true), listener('second', false)]);
		const state = createGameState('seed');

		engine.rules.emit({ type: 'cupWon', cupId: 'championship', circuit: 1 });
		const next = engine.deliver(state);
		expect(heard).toEqual([
			'first: cupWon',
			'second: cupWon',
			'first: circuitWon',
			'second: circuitWon',
		]);
		expect(next.run.tick).toBe(4);
		expect(engine.deliver(next)).toBe(next);
		expect(engine.events).toHaveLength(2);
	});
});
