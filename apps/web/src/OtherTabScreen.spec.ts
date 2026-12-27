import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MessageScreen } from './MessageScreen.tsx';
import { OtherTabScreen } from './OtherTabScreen.tsx';

type MessageProps = Parameters<typeof MessageScreen>[0];
const shown = vi.hoisted(() => ({ props: undefined as MessageProps | undefined }));
vi.mock('./MessageScreen.tsx', () => ({
	MessageScreen: (props: MessageProps) => {
		shown.props = props;
		return null;
	},
}));

/** Presses "Play here" and returns how often the game switched and the player was asked. */
function pressPlayHere(options: { unsavedText?: string; answer: boolean }) {
	const confirm = vi.fn(() => options.answer);
	const onPlayHere = vi.fn();
	vi.stubGlobal('window', { confirm });
	renderToString(createElement(OtherTabScreen, { onPlayHere, unsavedText: options.unsavedText }));
	shown.props!.onAction();
	return { asked: confirm.mock.calls.length, played: onPlayHere.mock.calls.length };
}

describe('OtherTabScreen', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('switches without asking when everything was saved', () => {
		expect(pressPlayHere({ answer: false })).toEqual({ asked: 0, played: 1 });
	});

	it('asks before it discards unsaved progress', () => {
		const unsavedText = 'progress';
		expect(pressPlayHere({ unsavedText, answer: false })).toEqual({ asked: 1, played: 0 });
		expect(pressPlayHere({ unsavedText, answer: true })).toEqual({ asked: 1, played: 1 });
	});
});
