import { exportSave, MemoryStorage, serializeGame } from '@cscremental/save';
import { tourContent, tourSamples } from '@cscremental/sim/tour-samples';
import { describe, expect, it, vi } from 'vitest';
import { GameSession } from '../../game/session.ts';
import screen from './screen.ts';
import { tourNews, TourNews } from './tour-news.ts';

it('keeps what Tours brought until the player has read it', () => {
	const news = new TourNews();
	const listener = vi.fn();
	news.subscribe(listener);

	const finished = { type: 'contractFinished', contractId: 'two-cups' } as const;
	const cosmetic = {
		type: 'tourReward',
		reward: { kind: 'cosmetic', cosmeticId: 'look' },
	} as const;
	const tourCase = { type: 'freeCase', caseId: 'box', count: 1, reason: 'tour' } as const;
	news.record(finished);
	news.record(cosmetic);
	news.record({ type: 'tourReward', reward: { kind: 'cases', caseId: null, count: 1 } });
	news.record(tourCase);
	news.record({ ...tourCase, reason: 'cup' });
	news.record({ type: 'cupWon', cupId: null, circuit: 2 });

	expect(news.get()).toEqual([finished, cosmetic, tourCase]);
	expect(listener).toHaveBeenCalledTimes(3);
	news.clear();
	expect(news.get()).toEqual([]);
});

it('tells only once that Tour cups were won', () => {
	const news = new TourNews();
	const won = { type: 'tourCupWon', seasonId: 'harbor' } as const;
	const finished = { type: 'contractFinished', contractId: 'harbor-cups' } as const;
	news.record(won);
	news.record(finished);
	news.record(won);
	expect(news.get()).toEqual([finished, won]);
});

describe('when another game replaces this one', () => {
	const now = Date.parse('2027-02-22T12:00:00Z');
	const otherGame = serializeGame(tourSamples.tourStart, now);

	/** A game that just told about an item, connected to the screen as in the shell. */
	async function openWithNews(): Promise<GameSession> {
		tourNews.clear();
		const session = await GameSession.open({
			content: tourContent,
			storage: new MemoryStorage(),
			now: () => now,
			createSeed: () => 'new',
			startFrom: tourSamples.tourItemChoice,
		});
		session.subscribeToEvents(screen.onEvent);
		session.subscribeToNewGame(screen.onNewGame);
		session.dispatch({ type: 'chooseTourItem', itemId: 'harbor-gloves' });
		expect(tourNews.get()).toMatchObject([{ type: 'tourItemChosen' }]);
		return session;
	}

	it('forgets the news after an import', async () => {
		const session = await openWithNews();
		await session.importText(exportSave(otherGame));
		expect(tourNews.get()).toEqual([]);
	});

	it('keeps the news when an import fails', async () => {
		const session = await openWithNews();
		await expect(session.importText('nonsense')).rejects.toThrow();
		expect(tourNews.get()).toHaveLength(1);
	});

	it('forgets the news after restoring a backup', async () => {
		const session = await openWithNews();
		await session.restoreBackup({ text: otherGame, savedAt: now, keptAt: now, versions: 'old' });
		expect(tourNews.get()).toEqual([]);
	});

	it('forgets the news after starting over', async () => {
		const session = await openWithNews();
		await session.startOver();
		expect(tourNews.get()).toEqual([]);
	});
});
