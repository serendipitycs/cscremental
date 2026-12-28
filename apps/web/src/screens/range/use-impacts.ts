import type { Aim, GameEvent, Target } from '@cscremental/sim';
import {
	useEffect,
	useEffectEvent,
	useLayoutEffect,
	useRef,
	useState,
	type RefObject,
} from 'react';
import type { ScreenProps } from '../../ui/screens.ts';
import { impactOf, type Impact } from './impacts.ts';

/** A little longer than the longest animation in `range.css`. */
const SHOWN_MILLISECONDS = 700;
/** Only the speed controls for testing get near this. */
const MOST_AT_ONCE = 12;

export type ShownImpact = Impact & { readonly id: number };

/** Turns events into impacts. Timers remove them, because without motion no animation ever ends. */
export function useImpacts(
	targets: readonly Target[],
	subscribeToEvents: ScreenProps['subscribeToEvents'],
	lastAim: RefObject<Aim | null>,
): readonly ShownImpact[] {
	const [impacts, setImpacts] = useState<readonly ShownImpact[]>([]);
	const nextId = useRef(1);
	const seen = useRef(targets);

	// Events arrive after the new state but before React shows it, so this still has the old targets.
	useLayoutEffect(() => {
		seen.current = targets;
	}, [targets]);

	const show = useEffectEvent((event: GameEvent) => {
		const impact = impactOf(event, seen.current, lastAim.current);
		if (!impact) return;
		const id = nextId.current++;
		setImpacts((shown) => [...shown, { ...impact, id }].slice(-MOST_AT_ONCE));
		setTimeout(() => {
			setImpacts((shown) => shown.filter((other) => other.id !== id));
		}, SHOWN_MILLISECONDS);
	});
	useEffect(() => subscribeToEvents((event) => show(event)), [subscribeToEvents]);

	return impacts;
}
