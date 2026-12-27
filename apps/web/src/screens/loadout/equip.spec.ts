import type { Command, CommandResult } from '@cscremental/sim';
import { samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { countChangedSlots, equipByHand } from './equip.ts';

const state = samples.lateGame;
const { loadouts } = state.permanent;
const ok: CommandResult = { ok: true, state, events: [] };
const support = { seat: 'support', slot: 'sidearm' } as const;
const entry = { seat: 'entry', slot: 'sidearm' } as const;
const entryCopy = loadouts.entry.sidearm!.copyId;
const supportCopy = loadouts.support.sidearm!.copyId;

function run(copyId: number, from?: typeof entry, refuse?: (command: Command) => boolean) {
	const commands: Command[] = [];
	const dispatch = (command: Command): CommandResult => {
		commands.push(command);
		return refuse?.(command) ? { ok: false, reason: 'unavailable' } : ok;
	};
	return { result: equipByHand(dispatch, loadouts, support, copyId, from), commands };
}

describe('equipByHand', () => {
	it('pins what the player chose', () => {
		expect(run(26).commands).toEqual([
			{ type: 'equipCopy', ...support, copyId: 26 },
			{ type: 'setSlotPinned', ...support, pinned: true },
		]);
	});

	it('swaps with the seat that uses the copy', () => {
		expect(run(entryCopy, entry).commands).toEqual([
			{ type: 'equipCopy', ...entry, copyId: null },
			{ type: 'equipCopy', ...support, copyId: entryCopy },
			{ type: 'equipCopy', ...entry, copyId: supportCopy },
			{ type: 'setSlotPinned', ...support, pinned: true },
		]);
	});

	it('gives the copy back when it can’t be used', () => {
		const { result, commands } = run(
			entryCopy,
			entry,
			(command) => command.type === 'equipCopy' && command.seat === 'support',
		);
		expect(result.ok).toBe(false);
		expect(commands.at(-1)).toEqual({ type: 'equipCopy', ...entry, copyId: entryCopy });
	});
});

it('counts the slots that got another copy', () => {
	expect(countChangedSlots(loadouts, loadouts)).toBe(0);
	const after = { ...loadouts, entry: loadouts.support };
	expect(countChangedSlots(loadouts, after)).toBe(5);
});
