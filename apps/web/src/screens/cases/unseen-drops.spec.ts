import { exportSave, MemoryStorage, serializeGame } from '@cscremental/save';
import type { GameEvent, OwnedCopy } from '@cscremental/sim';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { GameSession } from '../../game/session.ts';
import screen from './screen.ts';
import { UnseenDrops, unseenDrops } from './unseen-drops.ts';

const copy = (id: number): OwnedCopy => ({
	id,
	itemId: 'gold-blade',
	stars: 1,
	wear: 0.5,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
});
const opened = (...ids: number[]): GameEvent => ({
	type: 'casesOpened',
	caseId: 'box',
	copies: ids.map(copy),
});
const upgraded = (id: number): GameEvent => ({ type: 'copyUpgraded', copy: copy(id) });
const idsOf = (unseen: UnseenDrops) => unseen.get().copies.map(({ id }) => id);

describe('UnseenDrops', () => {
	it('collects openings and the upgrades they cause', () => {
		const unseen = new UnseenDrops();
		unseen.record(upgraded(1));
		unseen.record(opened(5, 6));
		unseen.record(upgraded(2));
		unseen.record(opened(7));
		expect(idsOf(unseen)).toEqual([5, 6, 7]);
		expect(unseen.get().upgradedIds).toEqual([2]);
	});

	it('keeps what arrived after the player looked', () => {
		const unseen = new UnseenDrops();
		unseen.record(opened(5, 6));
		const seen = unseen.get();
		unseen.record(opened(7));
		unseen.dismiss(seen);
		expect(idsOf(unseen)).toEqual([7]);
	});

	it('leaves out what the player opens, and keeps the rest', () => {
		const unseen = new UnseenDrops();
		unseen.record(opened(5));
		const result = unseen.ignoreDuring(() => {
			unseen.record(opened(6));
			return 'result';
		});
		expect(result).toBe('result');
		expect(idsOf(unseen)).toEqual([5]);
	});

	it('forgets the drops of another save', () => {
		const unseen = new UnseenDrops();
		unseen.record(opened(50, 51));
		unseen.record(opened(1));
		expect(idsOf(unseen)).toEqual([1]);
	});
});

describe('when another game replaces this one', () => {
	const now = Date.parse('2027-01-01T12:00:00Z');
	const otherGame = serializeGame(samples.fullTeam, now);

	/** A game where the Coach just opened a case, connected to the screen as in the shell. */
	async function openWithDrops(): Promise<GameSession> {
		const session = await GameSession.open({
			content: sampleContent,
			storage: new MemoryStorage(),
			now: () => now,
			createSeed: () => 'new',
			startFrom: samples.lateGame,
		});
		session.subscribeToNewGame(screen.onNewGame);
		unseenDrops.clear();
		screen.onEvent(opened(5));
		expect(idsOf(unseenDrops)).toEqual([5]);
		return session;
	}

	it('forgets the drops after an import', async () => {
		const session = await openWithDrops();
		await session.importText(exportSave(otherGame));
		expect(idsOf(unseenDrops)).toEqual([]);
	});

	it('forgets the drops after restoring a backup', async () => {
		const session = await openWithDrops();
		await session.restoreBackup({ text: otherGame, savedAt: now, keptAt: now, versions: null });
		expect(idsOf(unseenDrops)).toEqual([]);
	});

	it('forgets the drops after starting over', async () => {
		const session = await openWithDrops();
		await session.startOver();
		expect(idsOf(unseenDrops)).toEqual([]);
	});
});
