import { expect, it } from 'vitest';
import { buildContent } from '@cscremental/content';
import { content, contentFiles } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState } from '../state.ts';
import { caliberAfterCup } from './caliber.ts';
import { cupsUntilRank, RANKS } from './index.ts';

const cupsToRanks = (state: GameState, from = content) =>
	RANKS.map(({ id }) => cupsUntilRank(state, from, 'entry', id));

it('gives the ratings of the design, in whole numbers', () => {
	const ratings = [1000];
	for (let cups = 0; cups < 8; cups++) {
		ratings.push(caliberAfterCup(samples.start, content, ratings[cups]!, cups));
	}
	expect(ratings).toEqual([1000, 1050, 1107, 1170, 1238, 1310, 1385, 1463, 1543]);
});

it('reaches the ranks after 2, 4, 6 and 8 cups', () => {
	expect(cupsToRanks(samples.start)).toEqual([0, 2, 4, 6, 8]);
	expect(cupsToRanks(samples.twoRecruits)).toEqual([0, 1, 3, 5, 7]);
	expect(cupsToRanks(samples.lateGame)).toEqual([0, 0, 0, 0, 1]);
});

it('counts traits that raise Caliber', () => {
	const modifier = { stat: 'caliberGain', op: 'multiply', value: '2' };
	const trait = { id: 'closer', name: 'Closer', description: 'Test', modifier };
	const faster = buildContent({ ...contentFiles, 'recruits/traits/closer.json': trait });
	const recruits = {
		...samples.start.run.recruits,
		entry: { ...samples.newTeam.run.offers.entry[0]!, caliber: 1000, trainingLevel: 1 },
	};
	const state = { ...samples.start, run: { ...samples.start.run, recruits } };
	expect(state.run.recruits.entry.traitId).toBe('closer');
	expect(cupsToRanks(state, faster)[1]).toBe(1);
});
