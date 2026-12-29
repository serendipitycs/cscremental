import type { GameEvent } from '@cscremental/sim';
import { settingsStore } from '../ui/settings.ts';

type Tone = {
	readonly frequency: number;
	readonly duration: number;
	readonly type: OscillatorType;
	readonly gain: number;
};

const TONES: Record<string, Tone> = {
	body: { frequency: 420, duration: 0.05, type: 'square', gain: 0.18 },
	head: { frequency: 760, duration: 0.08, type: 'triangle', gain: 0.22 },
	miss: { frequency: 140, duration: 0.07, type: 'sawtooth', gain: 0.12 },
	cup: { frequency: 520, duration: 0.18, type: 'sine', gain: 0.2 },
};

let context: AudioContext | null = null;

function audio(): AudioContext | null {
	if (typeof AudioContext === 'undefined') return null;
	context ??= new AudioContext();
	if (context.state === 'suspended') void context.resume();
	return context;
}

function play(tone: Tone): void {
	const volume = settingsStore.get().volume;
	if (volume <= 0) return;
	const ctx = audio();
	if (!ctx) return;
	const oscillator = ctx.createOscillator();
	const gain = ctx.createGain();
	oscillator.type = tone.type;
	oscillator.frequency.value = tone.frequency;
	gain.gain.value = tone.gain * volume;
	oscillator.connect(gain);
	gain.connect(ctx.destination);
	oscillator.start();
	oscillator.stop(ctx.currentTime + tone.duration);
}

/** Short original tones for hits, misses and cup wins. Volume comes from settings. */
export function playGameSound(event: GameEvent): void {
	if (event.type === 'targetHit') {
		play(event.zone === 'head' || event.completes ? TONES.head! : TONES.body!);
	} else if (event.type === 'shotMissed') play(TONES.miss!);
	else if (event.type === 'cupWon' || event.type === 'tourCupWon') play(TONES.cup!);
}

/** Browsers start audio only after a gesture, so the first tap or click opens it. */
export function unlockAudio(): void {
	audio();
}
