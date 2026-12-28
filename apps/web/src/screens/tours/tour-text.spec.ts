import { formatWhole, notations } from '@cscremental/format';
import type { SeasonReward } from '@cscremental/content';
import type { Num } from '@cscremental/sim';
import { tourContent as content, tourSamples } from '@cscremental/sim/tour-samples';
import { describe, expect, it } from 'vitest';
import { contractProgress, newsText, rewardText } from './tour-text.ts';

const contract = (id: string) => content.contracts.get(id)!;

describe('contractProgress', () => {
	it('counts towards the target', () => {
		expect(contractProgress(contract('headshots'), 31)).toEqual({
			label: 'Headshots',
			value: 31 / 40,
			text: '31 / 40',
		});
	});

	it('shows income as time, which never reads 0s before it is finished', () => {
		expect(contractProgress(contract('income-600'), 412.35).text).toBe('3m 08s left');
		expect(contractProgress(contract('income-600'), 599.99).text).toBe('1s left');
	});
});

it('names every kind of reward', () => {
	const whole = (value: Num) => formatWhole(value, notations.standard);
	const text = (reward: SeasonReward) =>
		rewardText(reward, 'harbor-box', tourSamples.tourStart, content, whole);
	expect(text({ kind: 'cases', count: 1 })).toBe('harbor-box');
	expect(text({ kind: 'cases', count: 2 })).toBe('harbor-box ×2');
	expect(text({ kind: 'cosmetic', cosmeticId: 'harbor-look-1' })).toBe('harbor-look-1');
	expect(text({ kind: 'cosmetic', cosmeticId: 'gone' })).toBe('Cosmetic');
	expect(text(content.seasons.get('harbor')!.track.at(-1)!)).toBe('Signature look');
	expect(text({ kind: 'renown', bestRuns: 1 })).toBe('+950 Renown');
	expect(text({ kind: 'itemChoice', rarity: 'pink' })).toBe('Pink item of your choice');
});

it('tells that the signature look came', () => {
	const reward = { kind: 'signatureLook', cosmeticIds: ['harbor-signature-badgeframe'] } as const;
	expect(newsText({ type: 'tourReward', reward }, content)).toBe('New signature look');
});

it('tells what a contract paid, also when content no longer has it', () => {
	const text = (contractId: string) => newsText({ type: 'contractFinished', contractId }, content);
	expect(text('two-cups')).toBe('two-cups finished: +1 Mark');
	expect(text('any-week')).toBe('any-week finished: +5 Marks');
	expect(text('constructor')).toBe('Contract finished');
});

it('names a new look with its kind, and the season of a won Tour cup', () => {
	const look = (cosmeticId: string) =>
		newsText({ type: 'tourReward', reward: { kind: 'cosmetic', cosmeticId } }, content);
	expect(look('harbor-look-1')).toBe('New badge frame: harbor-look-1');
	expect(look('gone')).toBe('New cosmetic');
	expect(newsText({ type: 'tourCupWon', seasonId: 'harbor' }, content)).toBe('harbor Tour cup won');
	expect(newsText({ type: 'tourCupWon', seasonId: 'gone' }, content)).toBe('Tour cup won');
});
