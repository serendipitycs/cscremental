import { formatNum, formatWhole } from '@cscremental/format';
import { applyCommand, TICKS_PER_SECOND, type GameState, type RunState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { tourContent } from '@cscremental/sim/tour-samples';
import { describe, expect, it } from 'vitest';
import {
	ascensionSummary,
	firstAscensionOpens,
	isConfirmingAscension,
	missingForAscension,
	payoutProgress,
} from './ascension.ts';

const summaryOf = (state: GameState) => {
	const { lost, kept, ...pays } = ascensionSummary(state, content, {
		amount: (value) => formatNum(value),
		whole: (value) => formatWhole(value),
	});
	const byLabel = (lines: typeof lost) =>
		Object.fromEntries(lines.map(({ label, detail }) => [label, detail]));
	return { lost: byLabel(lost), kept: byLabel(kept), ...pays };
};
const withRun = (state: GameState, run: Partial<RunState>): GameState => ({
	...state,
	run: { ...state.run, ...run },
});

describe('ascensionSummary', () => {
	it('names everything the first ascension clears', () => {
		const { lost } = summaryOf(samples.readyToAscend);
		expect(lost['Your team']).toMatch(/^Sample_4, Sample_10, .* training and Caliber$/);
		expect(lost.Cash).toBe('3.40B');
		expect(lost['Aim upgrades']).toBe('48 levels');
		expect(lost.Cups).toBe('6 wins in this run, and your place in Circuit 2');
		expect(lost).toHaveProperty('Case price');
	});

	it('names a running Tour cup', () => {
		const tourCup = { seasonId: 'harbor', elapsedTicks: 900 };
		expect(summaryOf(samples.lateGame).lost).not.toHaveProperty('Tour cup');
		expect(summaryOf(withRun(samples.lateGame, { tourCup })).lost).toHaveProperty('Tour cup');
	});

	it('pays for the finished circuit on top of what the player has', () => {
		const { renown, fullRenown, circuit, renownAfter } = summaryOf(
			withRun(samples.lateGame, { tick: 26 * 60 * TICKS_PER_SECOND }),
		);
		// After 26 minutes, so it pays 80% of the full amount.
		expect(renown.toNumber()).toBe(584);
		expect(fullRenown.toNumber()).toBe(730);
		expect(circuit).toBe(73);
		expect(renownAfter.toNumber()).toBe(42_584);
	});

	it('lists what stays, and leaves out what the player never had', () => {
		expect(summaryOf(samples.lateGame).kept).toEqual({
			Items: '52 copies and all loadouts',
			'Unopened cases': '14',
			Renown: '42.0K',
			'Ascension tree': '15 levels',
			'The Coach': 'Works from the first minute',
			'Subbing out': 'No cup needs you to shoot',
			'Starred recruits': '1 alias',
			'Best circuit': 'Circuit 95',
		});
		expect(Object.keys(summaryOf(samples.readyToAscend).kept)).toEqual([
			'The Coach',
			'Subbing out',
			'Best circuit',
		]);
	});
});

describe('payoutProgress', () => {
	const after = (minutes: number) =>
		payoutProgress(withRun(samples.lateGame, { tick: minutes * 60 * TICKS_PER_SECOND }));

	it('knows when the payout starts and when it is full, and then says nothing', () => {
		expect(after(4)).toEqual({ share: 0, startsIn: '6m 00s', fullIn: '26m 00s' });
		expect(after(10)).toEqual({ share: 0, startsIn: null, fullIn: '20m 00s' });
		expect(after(26)).toEqual({ share: 0.8, startsIn: null, fullIn: '4m 00s' });
		expect(after(30)).toBeNull();
	});

	it('says nothing in the first run', () => {
		expect(payoutProgress(samples.readyToAscend)).toBeNull();
	});
});

describe('isConfirmingAscension', () => {
	const { readyToAscend } = samples;
	const asked = readyToAscend.permanent.ascensions;

	it('asks only after the player opened the dialog, and only while ascending is possible', () => {
		expect(isConfirmingAscension(asked, readyToAscend, content)).toBe(true);
		expect(isConfirmingAscension(null, readyToAscend, content)).toBe(false);
		const oneCupLeft = withRun(readyToAscend, { circuit: 1, cupsWon: 5 });
		expect(isConfirmingAscension(asked, oneCupLeft, content)).toBe(false);
	});

	it('does not ask again in the next run when the run ended by itself', () => {
		const result = applyCommand(readyToAscend, content, { type: 'ascend' });
		if (!result.ok) throw new Error(result.reason);
		expect(isConfirmingAscension(asked, result.state, content)).toBe(false);

		const readyAgain = withRun(result.state, readyToAscend.run);
		expect(isConfirmingAscension(asked, readyAgain, content)).toBe(false);
		expect(isConfirmingAscension(asked + 1, readyAgain, content)).toBe(true);
	});
});

describe('missingForAscension', () => {
	it('counts the cups up to the last one of the first circuit', () => {
		expect(missingForAscension(samples.fullTeam, content)).toBe(
			'Win 2 more cups to ascend. The last one is the championship.',
		);
		expect(missingForAscension(withRun(samples.fullTeam, { cupsWon: 5 }), content)).toBe(
			'Win the championship to ascend.',
		);
	});

	it('asks for one cup when a later run starts above finished circuits', () => {
		const placed = withRun(samples.lateGame, { circuit: 26, startCircuit: 26, cupsWon: 0 });
		expect(missingForAscension(placed, content)).toBe('Win one cup in this run to ascend.');
	});

	it('asks for the team in a later run, because nobody knows yet where it starts', () => {
		expect(missingForAscension(samples.newTeam, content)).toBe(
			'Sign your whole team first. Its strength decides where the run starts.',
		);
	});
});

describe('firstAscensionOpens', () => {
	it('names the Tour only when the game has a season', () => {
		expect(firstAscensionOpens(samples.readyToAscend, tourContent)).toMatch(/the Tree.*the Tour/);
		const withoutSeason = firstAscensionOpens(samples.readyToAscend, content);
		expect(withoutSeason).toContain('the Tree');
		expect(withoutSeason).not.toContain('Tour');
	});

	it('says nothing in later runs', () => {
		expect(firstAscensionOpens(samples.lateGame, tourContent)).toBeNull();
	});
});
