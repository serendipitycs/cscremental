import {
	useEffect,
	useRef,
	useSyncExternalStore,
	type MouseEventHandler,
	type ReactNode,
	type RefObject,
} from 'react';
import { Glyph } from './Glyph.tsx';
import type { Selection } from './LoadoutScreen.tsx';

/** Matches the width in `loadout.css` from which the details fit beside the loadouts. */
const WIDE = '(width >= 64rem)';

const subscribe = (listener: () => void) => {
	const query = window.matchMedia(WIDE);
	query.addEventListener('change', listener);
	return () => query.removeEventListener('change', listener);
};
const isWide = () => window.matchMedia(WIDE).matches;

interface Props {
	readonly selection: Selection;
	readonly onClose: () => void;
	readonly children: ReactNode;
}

/** A panel beside the loadouts on wide windows, and a sheet from the bottom on narrow ones. */
export function Details({ selection, onClose, children }: Props) {
	const wide = useSyncExternalStore(subscribe, isWide);
	const Frame = wide ? SidePanel : Sheet;
	return (
		<Frame selectionKey={JSON.stringify(selection)} onClose={onClose}>
			<button type="button" className="loadout-close" aria-label="Close" onClick={onClose}>
				<Glyph name="close" />
			</button>
			{children}
		</Frame>
	);
}

interface FrameProps {
	readonly selectionKey: string;
	readonly onClose: () => void;
	readonly children: ReactNode;
}

/** Gives the focus back to whatever opened the details last, once they are gone. */
function useReturnFocus(frame: RefObject<HTMLElement | null>, selectionKey: string): void {
	const opener = useRef<Element | null>(null);

	useEffect(() => {
		const active = document.activeElement;
		if (active !== document.body && !frame.current?.contains(active)) opener.current = active;
	}, [frame, selectionKey]);

	useEffect(
		() => () => {
			// The player may have moved on to something else already.
			if (document.activeElement !== document.body) return;
			if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
		},
		[],
	);
}

/**
 * Stops the second click of a double click when the first one opened something else here. It would
 * hit whatever appeared under the pointer, such as a button that combines copies.
 */
function useSameTargetClicks(selectionKey: string): MouseEventHandler {
	const clickedKey = useRef<string>(null);
	return (event) => {
		if (event.detail < 2) clickedKey.current = selectionKey;
		else if (clickedKey.current !== selectionKey) event.stopPropagation();
	};
}

function SidePanel({ selectionKey, onClose, children }: FrameProps) {
	const panel = useRef<HTMLElement>(null);
	useReturnFocus(panel, selectionKey);
	const onClickCapture = useSameTargetClicks(selectionKey);

	// Moves the keyboard here, so that the choices come right after the slot that opened them.
	useEffect(() => {
		panel.current?.scrollTo(0, 0);
		panel.current?.focus({ preventScroll: true });
	}, [selectionKey]);

	return (
		<aside
			ref={panel}
			className="panel loadout-details"
			aria-label="Details"
			tabIndex={-1}
			onClickCapture={onClickCapture}
			onKeyDown={(event) => {
				if (event.key === 'Escape') onClose();
			}}
		>
			{children}
		</aside>
	);
}

function Sheet({ selectionKey, onClose, children }: FrameProps) {
	const dialog = useRef<HTMLDialogElement>(null);

	useReturnFocus(dialog, selectionKey);
	const onClickCapture = useSameTargetClicks(selectionKey);

	useEffect(() => {
		if (!dialog.current?.open) dialog.current?.showModal();
	}, []);

	useEffect(() => {
		dialog.current?.scrollTo(0, 0);
	}, [selectionKey]);

	return (
		<dialog
			ref={dialog}
			className="loadout-sheet"
			aria-label="Details"
			onCancel={onClose}
			onClickCapture={onClickCapture}
			onClick={(event) => {
				if (event.target === event.currentTarget) onClose();
			}}
		>
			<div className="loadout-sheet-body">{children}</div>
		</dialog>
	);
}
