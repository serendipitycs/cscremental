import type { Recipe } from './synth.ts';

export type SoundName =
	| 'shot'
	/** On top of the shot, like the three below it. */
	| 'hit'
	/** A headshot, or the last hit on a plate or a pair. */
	| 'bestHit'
	| 'miss'
	/** The trigger of an empty gun. */
	| 'empty'
	/** The three parts of a reload. */
	| 'magazineOut'
	| 'magazineIn'
	| 'ready';

/** Punchy arcade: a hard crack and a tight low kick, driven until it is dense, and gone quickly. */
export const RECIPES: Readonly<Record<SoundName, Recipe>> = {
	shot: {
		layers: [
			{ type: 'blast', gain: 2.2, length: 0.0009 },
			{ type: 'noise', gain: 1.6, decay: 0.035, highpass: 1800, lowpass: [12000, 5000] },
			{ type: 'noise', gain: 3.4, decay: 0.085, highpass: 350, lowpass: [5000, 1300], sweep: 0.02 },
			{ type: 'noise', gain: 2.6, decay: 0.12, highpass: 150, lowpass: [1500, 500], sweep: 0.03 },
			{ type: 'tone', gain: 0.6, decay: 0.12, pitch: [270, 85], sweep: 0.018 },
			{ type: 'noise', at: 0.012, gain: 0.3, decay: 0.4, highpass: 250, lowpass: [2600, 800] },
			{ type: 'tone', at: 0.034, gain: 0.08, decay: 0.025, pitch: [3300, 2900] },
		],
		drive: 1.6,
		peak: 0.62,
		length: 0.32,
	},
	hit: {
		layers: [
			{ type: 'noise', at: 0.022, gain: 0.8, decay: 0.02, highpass: 2500, lowpass: [12000, 8000] },
			{ type: 'tone', at: 0.022, gain: 0.8, decay: 0.08, pitch: [2350, 1950], sweep: 0.01 },
			{ type: 'tone', at: 0.022, gain: 0.4, decay: 0.06, pitch: [3900, 3500], sweep: 0.01 },
			{ type: 'tone', at: 0.022, gain: 0.5, decay: 0.05, pitch: [700, 420], sweep: 0.01 },
		],
		drive: 1.6,
		peak: 0.34,
		length: 0.12,
	},
	bestHit: {
		layers: [
			{ type: 'noise', at: 0.022, gain: 1, decay: 0.02, highpass: 3000, lowpass: [14000, 9000] },
			{ type: 'tone', at: 0.022, gain: 0.7, decay: 0.12, pitch: [2093, 2093] },
			{ type: 'tone', at: 0.055, gain: 0.8, decay: 0.24, pitch: [3136, 3136] },
			{ type: 'tone', at: 0.055, gain: 0.35, decay: 0.2, pitch: [5460, 5460] },
			{ type: 'tone', at: 0.022, gain: 0.5, decay: 0.06, pitch: [900, 500], sweep: 0.012 },
		],
		drive: 1.5,
		peak: 0.22,
		length: 0.3,
	},
	miss: {
		layers: [
			{ type: 'noise', at: 0.03, gain: 1, decay: 0.12, highpass: 200, lowpass: [1600, 500] },
			{ type: 'tone', at: 0.03, gain: 0.5, decay: 0.09, pitch: [240, 110], sweep: 0.02 },
		],
		drive: 1.2,
		peak: 0.22,
		length: 0.18,
	},
	empty: {
		layers: [
			{ type: 'noise', gain: 1, decay: 0.018, highpass: 1800, lowpass: [9000, 6000] },
			{ type: 'tone', gain: 0.6, decay: 0.03, pitch: [1700, 1300] },
			{ type: 'noise', at: 0.045, gain: 0.5, decay: 0.015, highpass: 2500, lowpass: [9000, 6000] },
		],
		drive: 1.3,
		peak: 0.24,
		length: 0.09,
	},
	magazineOut: {
		layers: [
			{ type: 'noise', gain: 0.8, decay: 0.02, highpass: 2000, lowpass: [9000, 5000] },
			{
				type: 'noise',
				at: 0.03,
				gain: 0.35,
				attack: 0.03,
				decay: 0.16,
				highpass: 900,
				lowpass: [2500, 4500],
				sweep: 0.05,
			},
			{ type: 'tone', at: 0.13, gain: 0.5, decay: 0.05, pitch: [620, 480] },
			{ type: 'noise', at: 0.13, gain: 0.7, decay: 0.03, highpass: 900, lowpass: [6000, 3000] },
		],
		drive: 1.4,
		peak: 0.26,
		length: 0.24,
	},
	magazineIn: {
		layers: [
			{
				type: 'noise',
				gain: 0.35,
				attack: 0.03,
				decay: 0.12,
				highpass: 900,
				lowpass: [4500, 2500],
				sweep: 0.05,
			},
			{ type: 'noise', at: 0.075, gain: 1, decay: 0.035, highpass: 700, lowpass: [8000, 3500] },
			{ type: 'tone', at: 0.075, gain: 0.8, decay: 0.07, pitch: [330, 190], sweep: 0.015 },
			{ type: 'tone', at: 0.075, gain: 0.3, decay: 0.04, pitch: [2300, 2100] },
		],
		drive: 1.6,
		peak: 0.32,
		length: 0.2,
	},
	ready: {
		layers: [
			{ type: 'noise', gain: 0.9, decay: 0.03, highpass: 1400, lowpass: [9000, 4500] },
			{ type: 'tone', gain: 0.35, decay: 0.04, pitch: [1500, 1250] },
			{
				type: 'noise',
				at: 0.02,
				gain: 0.25,
				attack: 0.02,
				decay: 0.12,
				highpass: 1600,
				lowpass: [3500, 6000],
				sweep: 0.04,
			},
			{ type: 'noise', at: 0.115, gain: 1.2, decay: 0.035, highpass: 1000, lowpass: [11000, 4500] },
			{ type: 'tone', at: 0.115, gain: 0.6, decay: 0.06, pitch: [520, 340], sweep: 0.015 },
			{ type: 'tone', at: 0.115, gain: 0.35, decay: 0.06, pitch: [2650, 2500] },
		],
		drive: 1.6,
		peak: 0.34,
		length: 0.24,
	},
};
