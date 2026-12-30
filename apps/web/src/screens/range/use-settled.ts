import { useEffect, useState } from 'react';

/** Longer than the pause between two clicks of a player who buys as fast as possible. */
export const SETTLE_MILLISECONDS = 1000;

/**
 * Which upgrades may sit at the bottom because they are bought out. One that was just finished keeps
 * its place until the player hasn't pressed anything in the list for a moment. Otherwise the next
 * upgrade would slide under the pointer, and a quick click would buy it.
 */
export function useSettled(finished: readonly string[]) {
	const now = finished.join(' ');
	const [settled, setSettled] = useState(now);
	const [presses, setPresses] = useState(0);

	useEffect(() => {
		if (now === settled) return;
		const timer = setTimeout(() => setSettled(now), SETTLE_MILLISECONDS);
		return () => clearTimeout(timer);
	}, [now, settled, presses]);

	return {
		settled: settled.split(' ').filter((id) => finished.includes(id)),
		onPress: () => setPresses((count) => count + 1),
	};
}
