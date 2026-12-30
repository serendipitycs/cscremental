import { RECIPES, type SoundName } from './recipes.ts';
import { SAMPLE_RATE, synthesize } from './synth.ts';

/** Players hear shots far more often than anything else, so those repeat the least. */
const VARIANTS: Readonly<Record<SoundName, number>> = {
	shot: 5,
	hit: 3,
	bestHit: 2,
	miss: 3,
	empty: 1,
	magazineOut: 1,
	magazineIn: 1,
	ready: 1,
};
/** How far the pitch strays on top of the variants, up or down. */
const PITCH_SPREAD = 0.025;
/** A tab that was in the background plays many ticks at once. That is one shot, not a wall of noise. */
const SHORTEST_GAP = 0.025;
/** The time constant with which a shot makes room for the next one, so that tails never pile up. */
const MAKE_ROOM = 0.03;
/** Everything below this passes unchanged. Above it, the output bends towards 1 instead of clipping. */
const KNEE = 0.85;
/** The most that can meet in one sample before the limiter runs out of curve. */
const LIMITER_RANGE = 4;

/** Every sound, made on first use or ahead of time with `prepareNext`. */
export class SoundBank {
	readonly #buffers = new Map<string, AudioBuffer>();

	/** Makes one more sound ahead of time, so that no shot has to wait. False once all are made. */
	prepareNext(): boolean {
		for (const name of Object.keys(VARIANTS) as SoundName[]) {
			for (let variant = 0; variant < VARIANTS[name]; variant++) {
				if (this.#buffers.has(`${name}/${variant}`)) continue;
				this.get(name, variant);
				return true;
			}
		}
		return false;
	}

	get(name: SoundName, variant: number): AudioBuffer {
		const key = `${name}/${variant}`;
		let buffer = this.#buffers.get(key);
		if (!buffer) {
			const samples = synthesize(RECIPES[name], variant);
			buffer = new AudioBuffer({ length: samples.length, sampleRate: SAMPLE_RATE });
			buffer.copyToChannel(samples, 0);
			this.#buffers.set(key, buffer);
		}
		return buffer;
	}
}

/** Plays the sounds of a bank. It never delays them, which a compressor node would. */
export class SoundPlayer {
	/** For sounds from elsewhere, so that the limiter and the volume count for them too. */
	readonly input: AudioNode;
	readonly #context: BaseAudioContext;
	readonly #bank: SoundBank;
	readonly #random: () => number;
	readonly #volume: GainNode;
	readonly #lastPlayed = new Map<SoundName, { readonly at: number; readonly variant: number }>();
	#lastShot: GainNode | null = null;

	constructor(context: BaseAudioContext, bank: SoundBank, random: () => number = Math.random) {
		this.#context = context;
		this.#bank = bank;
		this.#random = random;
		const input = new GainNode(context, { gain: 1 / LIMITER_RANGE });
		const limiter = new WaveShaperNode(context, { curve: limiterCurve() });
		this.#volume = new GainNode(context);
		input.connect(limiter).connect(this.#volume).connect(context.destination);
		this.input = input;
	}

	setVolume(volume: number): void {
		this.#volume.gain.value = volume;
	}

	play(name: SoundName, at = this.#context.currentTime): void {
		const last = this.#lastPlayed.get(name);
		if (last && at - last.at < SHORTEST_GAP) return;
		const count = VARIANTS[name];
		// Any variant but the last one, because the ear notices a repeat at once.
		const step = count > 1 ? 1 + Math.floor(this.#random() * (count - 1)) : 0;
		const variant = last ? (last.variant + step) % count : 0;
		this.#lastPlayed.set(name, { at, variant });

		const source = new AudioBufferSourceNode(this.#context, {
			buffer: this.#bank.get(name, variant),
			playbackRate: 1 + PITCH_SPREAD * (2 * this.#random() - 1),
		});
		if (name === 'shot') {
			this.#lastShot?.gain.setTargetAtTime(0, at, MAKE_ROOM);
			this.#lastShot = new GainNode(this.#context);
			source.connect(this.#lastShot).connect(this.input);
		} else {
			source.connect(this.input);
		}
		source.start(at);
	}
}

/** The gain before it shrinks the input to the range from -1 to 1 that a curve covers. */
export function limiterCurve(): Float32Array<ArrayBuffer> {
	const curve = new Float32Array(8193);
	for (let i = 0; i < curve.length; i++) {
		const input = ((2 * i) / (curve.length - 1) - 1) * LIMITER_RANGE;
		const over = Math.abs(input) - KNEE;
		const room = 1 - KNEE;
		curve[i] = over <= 0 ? input : Math.sign(input) * (KNEE + room * Math.tanh(over / room));
	}
	return curve;
}
