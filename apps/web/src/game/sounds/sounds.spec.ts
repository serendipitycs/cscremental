import { describe, expect, it } from 'vitest';
import { limiterCurve } from './player.ts';
import { RECIPES, type SoundName } from './recipes.ts';
import { reloadSounds } from './reload.ts';
import { SAMPLE_RATE, synthesize } from './synth.ts';

const peakOf = (samples: Float32Array) =>
	samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
const loudnessOf = (samples: Float32Array) =>
	Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);
const between = (samples: Float32Array, from: number, to: number) =>
	samples.subarray(from * SAMPLE_RATE, to * SAMPLE_RATE);

describe('the sounds', () => {
	const shot = synthesize(RECIPES.shot, 0);

	it.each(Object.keys(RECIPES) as SoundName[])('makes a clean %s', (name) => {
		const samples = synthesize(RECIPES[name], 0);
		expect(peakOf(samples)).toBeCloseTo(RECIPES[name].peak, 5);
		expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.001);
		expect(synthesize(RECIPES[name], 0)).toEqual(samples);
	});

	it('starts a shot at once and lets it fall like a gun', () => {
		expect(peakOf(between(shot, 0, 0.001))).toBeGreaterThan(RECIPES.shot.peak / 3);
		expect(peakOf(between(shot, 0, 0.01))).toBeCloseTo(RECIPES.shot.peak, 5);
		expect(loudnessOf(between(shot, 0.1, 0.15))).toBeLessThan(
			loudnessOf(between(shot, 0, 0.02)) / 4,
		);
	});

	it('makes every shot a little different', () => {
		expect(synthesize(RECIPES.shot, 1)).not.toEqual(shot);
	});

	it('leaves room for a hit on top of a shot', () => {
		expect(RECIPES.shot.peak + Math.max(RECIPES.hit.peak, RECIPES.bestHit.peak)).toBeLessThan(1.1);
		const hit = synthesize(RECIPES.hit, 0);
		expect(peakOf(between(hit, 0, 0.012))).toBeLessThan(0.01);
	});
});

it('never lets the output clip, and changes nothing at normal levels', () => {
	const curve = limiterCurve();
	expect(peakOf(curve)).toBeLessThanOrEqual(1);
	const middle = (curve.length - 1) / 2;
	expect(curve[middle]).toBe(0);
	// An eighth of the way up to 4 is 0.5.
	expect(curve[middle + middle / 8]).toBeCloseTo(0.5, 6);
	for (let i = 1; i < curve.length; i++) expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1]!);
});

describe('reloadSounds', () => {
	const loaded = { ammo: 10, reloadTicksLeft: null };
	const reloading = (reloadTicksLeft: number) => ({ ammo: 0, reloadTicksLeft });

	it('clicks first when the magazine was empty', () => {
		const empty = { ammo: 0, reloadTicksLeft: null };
		expect(reloadSounds(empty, reloading(20))).toEqual(['empty', 'magazineOut']);
		const halfFull = { ammo: 4, reloadTicksLeft: null };
		expect(reloadSounds(halfFull, { ammo: 4, reloadTicksLeft: 20 })).toEqual(['magazineOut']);
	});

	it('plays each part once during a reload', () => {
		const heard: SoundName[] = [];
		for (let left = 20; left > 1; left--) {
			heard.push(...reloadSounds(reloading(left), reloading(left - 1)));
		}
		heard.push(...reloadSounds(reloading(1), loaded));
		expect(heard).toEqual(['magazineIn', 'ready']);
	});

	it('still ends the reload when it is cut short', () => {
		expect(reloadSounds(reloading(15), loaded)).toEqual(['ready']);
	});

	it('is silent while nothing is reloaded', () => {
		expect(reloadSounds(loaded, { ...loaded, ammo: 9 })).toEqual([]);
	});
});
