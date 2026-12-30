import type { GameEvent } from '@cscremental/sim';
import { settingsStore } from '../ui/settings.ts';
import type { Snapshot } from './session.ts';
import { SoundBank, SoundPlayer } from './sounds/player.ts';
import { reloadSounds } from './sounds/reload.ts';

const CUP = { frequency: 520, duration: 0.18, type: 'sine', gain: 0.2 } as const;
/** Between the click of an empty gun and its reload. */
const AFTER_EMPTY = 0.12;

const bank = new SoundBank();
let opened: { readonly context: AudioContext; readonly player: SoundPlayer } | null = null;

function open() {
	if (typeof AudioContext === 'undefined') return null;
	if (!opened) {
		const context = new AudioContext();
		const player = new SoundPlayer(context, bank);
		const followVolume = () => player.setVolume(settingsStore.get().volume);
		followVolume();
		settingsStore.subscribe(followVolume);
		opened = { context, player };
	}
	if (opened.context.state === 'suspended') void opened.context.resume();
	return opened;
}

const openUnlessMuted = () => (settingsStore.get().volume > 0 ? open() : null);

/** Every shot, what it hit, and cup wins. */
export function playGameSound(event: GameEvent): void {
	if (event.type === 'targetHit') {
		const player = openUnlessMuted()?.player;
		player?.play('shot');
		player?.play(event.zone === 'head' || event.completes ? 'bestHit' : 'hit');
	} else if (event.type === 'shotMissed') {
		const player = openUnlessMuted()?.player;
		player?.play('shot');
		player?.play('miss');
	} else if (event.type === 'cupWon' || event.type === 'tourCupWon') {
		playCup();
	}
}

export function playReloadSounds(before: Snapshot, after: Snapshot): void {
	const names = reloadSounds(before.state.session.range, after.state.session.range);
	if (names.length === 0) return;
	const sound = openUnlessMuted();
	names.forEach((name, index) => {
		sound?.player.play(name, sound.context.currentTime + index * AFTER_EMPTY);
	});
}

function playCup(): void {
	const sound = openUnlessMuted();
	if (!sound) return;
	const { context, player } = sound;
	const oscillator = new OscillatorNode(context, { type: CUP.type, frequency: CUP.frequency });
	oscillator.connect(new GainNode(context, { gain: CUP.gain })).connect(player.input);
	oscillator.start();
	oscillator.stop(context.currentTime + CUP.duration);
}

/** Makes the sounds in short steps between frames, so that the first shot is as fast as any other. */
export function prepareSounds(): () => void {
	if (typeof AudioContext === 'undefined') return () => {};
	let next = setTimeout(function step() {
		if (bank.prepareNext()) next = setTimeout(step);
	});
	return () => clearTimeout(next);
}

/** Browsers start audio only after a gesture, so the first tap or click opens it. */
export function unlockAudio(): void {
	open();
}
