import { expect, it, vi } from 'vitest';
import { TourNews } from './tour-news.ts';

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
