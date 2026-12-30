/** Seconds, Hz and linear gain everywhere. A `decay` is the time in which a layer drops by 60 dB. */
export type Layer =
	/** The pressure wave of a muzzle: a jump, then a short dip. The shorter it is, the sharper it cracks. */
	| { readonly type: 'blast'; readonly at?: number; readonly gain: number; readonly length: number }
	| {
			readonly type: 'noise';
			readonly at?: number;
			readonly gain: number;
			readonly attack?: number;
			readonly decay: number;
			readonly highpass: number;
			/** Closes from the first to the second over `sweep`, like a bang that dulls as it fades. */
			readonly lowpass: readonly [from: number, to: number];
			readonly sweep?: number;
	  }
	| {
			readonly type: 'tone';
			readonly at?: number;
			readonly gain: number;
			readonly attack?: number;
			readonly decay: number;
			readonly pitch: readonly [from: number, to: number];
			readonly sweep?: number;
	  };

export interface Recipe {
	readonly layers: readonly Layer[];
	/** Saturation. 1 is almost clean, and more adds the density of an arcade gun. */
	readonly drive: number;
	/** The loudest sample, from 0 to 1. */
	readonly peak: number;
	/** Where the sound ends. */
	readonly length: number;
}

export const SAMPLE_RATE = 48_000;

/** The filters follow their sweep in steps, because a new cutoff costs more than a sample. */
const SWEEP_STEP = 16;
const FADE_OUT = 0.006;
/** Takes out what no small speaker can play, but would still use up headroom. */
const RUMBLE = 30;

/**
 * The same recipe and variant always give the same samples. Variants differ about as much as two shots
 * from one gun, so that rapid fire doesn't sound like a machine.
 */
export function synthesize(recipe: Recipe, variant: number): Float32Array<ArrayBuffer> {
	const random = noiseFrom(variant + 1);
	const samples = new Float32Array(Math.ceil(recipe.length * SAMPLE_RATE));
	for (const layer of recipe.layers) addLayer(samples, layer, random);

	for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i]! * recipe.drive);
	filter(samples, 'highpass', () => RUMBLE);

	const fade = FADE_OUT * SAMPLE_RATE;
	let loudest = 0;
	for (let i = 0; i < samples.length; i++) {
		samples[i]! *= Math.min(1, (samples.length - 1 - i) / fade);
		loudest = Math.max(loudest, Math.abs(samples[i]!));
	}
	for (let i = 0; i < samples.length; i++) samples[i]! *= recipe.peak / loudest;
	return samples;
}

function addLayer(samples: Float32Array, layer: Layer, random: () => number): void {
	const vary = (value: number, share: number) => value * (1 + share * random());
	const start = Math.round(vary(layer.at ?? 0, 0.05) * SAMPLE_RATE);
	const gain = vary(layer.gain, 0.12);
	if (start >= samples.length) return;

	if (layer.type === 'blast') {
		const length = vary(layer.length, 0.1) * SAMPLE_RATE;
		for (let i = start; i < samples.length && i - start < length * 8; i++) {
			const passed = (i - start) / length;
			samples[i]! += gain * (1 - passed) * Math.exp(-passed);
		}
		return;
	}

	const attack = (layer.attack ?? 0.0003) * SAMPLE_RATE;
	const decay = vary(layer.decay, 0.08) * SAMPLE_RATE;
	const envelope = (i: number) => Math.min(1, i / attack) * 10 ** ((-3 * i) / decay);
	const sweep = (layer.sweep ?? layer.decay / 3) * SAMPLE_RATE;
	const pitch = 1 + 0.03 * random();
	const glide = ([from, to]: readonly [number, number]) => {
		return (i: number) => pitch * (to + (from - to) * Math.exp(-i / sweep));
	};

	if (layer.type === 'tone') {
		const frequency = glide(layer.pitch);
		let phase = 0;
		for (let i = 0; start + i < samples.length; i++) {
			samples[start + i]! += gain * envelope(i) * Math.sin(phase);
			phase += (2 * Math.PI * frequency(i)) / SAMPLE_RATE;
		}
		return;
	}

	const noise = new Float32Array(samples.length - start);
	for (let i = 0; i < noise.length; i++) noise[i] = random();
	filter(noise, 'lowpass', glide(layer.lowpass));
	filter(noise, 'highpass', () => layer.highpass * pitch);
	for (let i = 0; i < noise.length; i++) samples[start + i]! += gain * envelope(i) * noise[i]!;
}

/** A state variable filter with 12 dB per octave, which stays stable while its cutoff moves. */
function filter(
	samples: Float32Array,
	type: 'lowpass' | 'highpass',
	cutoff: (i: number) => number,
): void {
	const damping = Math.SQRT2;
	let g = 0;
	let scale = 0;
	let low = 0;
	let band = 0;
	for (let i = 0; i < samples.length; i++) {
		if (i % SWEEP_STEP === 0) {
			g = Math.tan((Math.PI * Math.min(cutoff(i), SAMPLE_RATE * 0.45)) / SAMPLE_RATE);
			scale = 1 / (1 + g * (g + damping));
		}
		const input = samples[i]!;
		const high = (input - (damping + g) * band - low) * scale;
		const nextBand = g * high + band;
		const nextLow = g * nextBand + low;
		band = g * high + nextBand;
		low = g * nextBand + nextLow;
		samples[i] = type === 'lowpass' ? nextLow : high;
	}
}

/** Even noise from -1 to 1. Seeded, so that tests hear what players hear. */
function noiseFrom(seed: number): () => number {
	let state = Math.imul(seed, 0x9e3779b9) | 1;
	return () => {
		state ^= state << 13;
		state ^= state >>> 17;
		state ^= state << 5;
		return state / 2 ** 31;
	};
}
