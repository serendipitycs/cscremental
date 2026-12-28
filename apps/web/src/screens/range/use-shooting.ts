import { hasAimUnlock, type Aim, type AimMode } from '@cscremental/sim';
import { useEffect, useEffectEvent, useRef, type PointerEvent } from 'react';
import type { ScreenProps } from '../../ui/screens.ts';
import { prefersLanes, rememberLanes } from './aim-choice.ts';
import { aimFrom, isSameLane, laneOfKey } from './aim.ts';

type PointerMode = Exclude<AimMode, 'lanes'>;

/** Turns mouse, touch and keys into commands. Shots go out on press, never on release. */
export function useShooting({ snapshot, content, dispatch }: ScreenProps) {
	const { range } = snapshot.state.session;
	const canHold = hasAimUnlock(snapshot.state, content, 'holdToFire');
	/** Fingers and keys that are down, in the order they were pressed. The last one aims. */
	const held = useRef(new Map<number | string, Aim | null>());
	const lastAim = useRef<Aim | null>(null);
	const pointerMode = useRef<PointerMode | null>(null);

	function shoot(aim: Aim) {
		lastAim.current = aim;
		dispatch({ type: 'shoot', aim });
	}

	function holdLast() {
		const aim = [...held.current.values()].at(-1) ?? null;
		if (aim) lastAim.current = aim;
		dispatch({ type: 'holdFire', aim });
	}

	function press(source: number | string, aim: Aim) {
		shoot(aim);
		if (!canHold) return;
		held.current.delete(source);
		held.current.set(source, aim);
		holdLast();
	}

	function move(source: number | string, aim: Aim | null) {
		const before = held.current.get(source);
		if (before === undefined || (before === null && aim === null)) return;
		if (before && isSameLane(before, aim)) return;
		held.current.set(source, aim);
		holdLast();
	}

	function release(source: number | string) {
		if (held.current.delete(source)) holdLast();
	}

	function releaseAll() {
		if (held.current.size === 0) return;
		held.current.clear();
		holdLast();
	}

	function setMode(mode: AimMode) {
		const isTouch = (pointerMode.current ?? devicePointer()) === 'touch';
		if (mode === range.mode && isTouch === range.isTouch) return;
		if (mode !== range.mode) releaseAll();
		dispatch({ type: 'setAimMode', mode, isTouch });
	}

	/** Some devices have both a mouse and a touch screen, so this follows the one in use. */
	function follow(event: PointerEvent) {
		pointerMode.current = event.pointerType === 'touch' ? 'touch' : 'mouse';
		setMode(range.mode === 'lanes' ? 'lanes' : pointerMode.current);
	}

	function setLanes(lanes: boolean) {
		rememberLanes(lanes);
		setMode(lanes ? 'lanes' : (pointerMode.current ?? devicePointer()));
	}

	const onOpen = useEffectEvent(() => setMode(prefersLanes() ? 'lanes' : devicePointer()));
	const onLeave = useEffectEvent(releaseAll);
	const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
		if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
		if (event.key.toLowerCase() === 'r') dispatch({ type: 'reload' });
		const lane = laneOfKey(event.code);
		if (lane !== null && range.mode === 'lanes') press(event.code, { lane });
	});
	const onKeyUp = useEffectEvent((event: KeyboardEvent) => release(event.code));

	useEffect(() => {
		const keyDown = (event: KeyboardEvent) => onKeyDown(event);
		const keyUp = (event: KeyboardEvent) => onKeyUp(event);
		// A page without focus never hears the release.
		const leave = () => onLeave();
		window.addEventListener('keydown', keyDown);
		window.addEventListener('keyup', keyUp);
		window.addEventListener('blur', leave);
		onOpen();
		return () => {
			window.removeEventListener('keydown', keyDown);
			window.removeEventListener('keyup', keyUp);
			window.removeEventListener('blur', leave);
			onLeave();
		};
	}, []);

	const aimOf = (event: PointerEvent<HTMLElement>) =>
		aimFrom(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY, range.mode);

	return {
		lastAim,
		setLanes,
		shoot,
		stageHandlers: {
			onPointerDown: (event: PointerEvent<HTMLElement>) => {
				if (event.pointerType === 'mouse' && event.button !== 0) return;
				const aim = aimOf(event);
				if (!aim) return;
				// Keeps the moves and the release coming when the pointer leaves the range.
				event.currentTarget.setPointerCapture(event.pointerId);
				press(event.pointerId, aim);
				// After the shot, because a new mode replaces the targets the player just aimed at.
				follow(event);
			},
			onPointerMove: (event: PointerEvent<HTMLElement>) => {
				if (event.pointerType === 'mouse' && held.current.size === 0) follow(event);
				move(event.pointerId, aimOf(event));
			},
			onPointerUp: (event: PointerEvent<HTMLElement>) => release(event.pointerId),
			onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event.pointerId),
			onLostPointerCapture: (event: PointerEvent<HTMLElement>) => release(event.pointerId),
		},
	};
}

const devicePointer = (): PointerMode =>
	window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
