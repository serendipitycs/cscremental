import { SLOTS, type Command, type CommandResult } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { countChangedSlots, equipByHand } from './equip.ts';

const state = samples.lateGame;
const { loadouts } = state.permanent;
const ok: CommandResult = { ok: true, state, events: [] };
const support = { seat: 'support', slot: 'sidearm' } as const;

function run(refuse?: Command['type']) {
	const commands: Command[] = [];
	const dispatch = (command: Command): CommandResult => {
		commands.push(command);
		return command.type === refuse ? { ok: false, reason: 'unavailable' } : ok;
	};
	return { result: equipByHand(dispatch, support, 26), commands };
}

describe('equipByHand', () => {
	it('pins what the player chose', () => {
		expect(run().commands).toEqual([
			{ type: 'equipCopy', ...support, copyId: 26 },
			{ type: 'setSlotPinned', ...support, pinned: true },
		]);
	});

	it('doesn’t pin the present item when the new one is refused', () => {
		const { result, commands } = run('equipCopy');
		expect(result.ok).toBe(false);
		expect(commands).toHaveLength(1);
	});
});

it('counts the open slots that got another copy', () => {
	expect(countChangedSlots(loadouts, loadouts, SLOTS)).toBe(0);
	const after = { ...loadouts, entry: loadouts.support };
	expect(countChangedSlots(loadouts, after, SLOTS)).toBe(5);
	expect(countChangedSlots(loadouts, after, ['sidearm', 'primary'])).toBe(2);
});
