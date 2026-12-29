import type { GameState } from '../state.ts';

/**
 * Best circuit that opens each later unlock. Map pool, Rivals, Academy and Invitationals are listed
 * so they can use the same gate later.
 */
export const UNLOCK_CIRCUITS = {
	secondSquad: 10,
	mapPool: 25,
	rivals: 40,
	academy: 60,
	invitationals: 75,
} as const;

export type UnlockId = keyof typeof UNLOCK_CIRCUITS;

/** True once any run has finished that circuit. */
export function isUnlockOpen({ permanent }: GameState, unlock: UnlockId): boolean {
	return permanent.bestCircuit >= UNLOCK_CIRCUITS[unlock];
}
