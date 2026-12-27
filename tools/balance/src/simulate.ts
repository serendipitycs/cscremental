import type { Content } from '@cscremental/content';
import {
	advance,
	applyCommand,
	computeStats,
	countOf,
	createGameState,
	TICKS_PER_SECOND,
	upgradeCost,
	type GameState,
	type Num,
} from '@cscremental/sim';

export interface SimulationOptions {
	readonly seconds: number;
	readonly actionsPerSecond: number;
	readonly seed: string;
}

export interface Checkpoint {
	readonly second: number;
	readonly money: Num;
	readonly manualIncome: Num;
	readonly passiveIncome: Num;
	readonly upgradesBought: number;
}

export interface UpgradeSummary {
	readonly id: string;
	readonly level: number;
	/** Null when it was never bought. */
	readonly firstBoughtAt: number | null;
}

export interface SimulationReport {
	readonly checkpoints: readonly Checkpoint[];
	readonly upgrades: readonly UpgradeSummary[];
	/** The longest time without a purchase, including the wait before the end. */
	readonly longestWait: { readonly from: number; readonly to: number };
}

const CHECKPOINT_SECONDS = [30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 28800, 86400];

/**
 * Plays with one fixed policy: act at a steady rate and always buy the cheapest upgrade as soon as
 * it is affordable. Real players do better, so compare reports with each other.
 */
export function simulate(content: Content, options: SimulationOptions): SimulationReport {
	let state = createGameState(options.seed);
	const checkpoints: Checkpoint[] = [];
	const firstBoughtAt = new Map<string, number>();
	let upgradesBought = 0;
	let lastPurchase = 0;
	let longestWait = { from: 0, to: 0 };
	let actionsDone = 0;

	const recordWait = (to: number) => {
		if (to - lastPurchase > longestWait.to - longestWait.from) {
			longestWait = { from: lastPurchase, to };
		}
	};

	const checkpointSeconds = new Set([
		...CHECKPOINT_SECONDS.filter((second) => second < options.seconds),
		options.seconds,
	]);
	const totalTicks = options.seconds * TICKS_PER_SECOND;

	for (let tick = 1; tick <= totalTicks; tick++) {
		const second = tick / TICKS_PER_SECOND;
		state = advance(state, content, 1).state;

		const actionsDue = Math.floor(second * options.actionsPerSecond);
		for (; actionsDone < actionsDue; actionsDone++) {
			const result = applyCommand(state, content, { type: 'manualAction' });
			if (result.ok) state = result.state;
		}

		for (;;) {
			const upgradeId = cheapestUpgrade(state, content);
			if (upgradeId === null) break;
			const result = applyCommand(state, content, { type: 'buyUpgrade', upgradeId });
			if (!result.ok) break;
			state = result.state;
			upgradesBought++;
			if (!firstBoughtAt.has(upgradeId)) firstBoughtAt.set(upgradeId, second);
			recordWait(second);
			lastPurchase = second;
		}

		if (checkpointSeconds.has(second)) {
			const { money } = state.run;
			if (!Number.isFinite(money.mantissa) || !Number.isFinite(money.exponent) || money.lt(0)) {
				throw new Error(`Money became invalid after ${second} seconds: ${money.toString()}`);
			}
			checkpoints.push({ second, money, ...computeStats(state, content), upgradesBought });
		}
	}
	recordWait(options.seconds);

	return {
		checkpoints,
		upgrades: [...content.upgrades.keys()].map((id) => ({
			id,
			level: countOf(state.run.upgradeLevels, id),
			firstBoughtAt: firstBoughtAt.get(id) ?? null,
		})),
		longestWait,
	};
}

function cheapestUpgrade(state: GameState, content: Content): string | null {
	let cheapest: { id: string; cost: Num } | null = null;
	for (const upgrade of content.upgrades.values()) {
		const level = countOf(state.run.upgradeLevels, upgrade.id);
		if (upgrade.maxLevel !== undefined && level >= upgrade.maxLevel) continue;
		const cost = upgradeCost(upgrade, level);
		if (!cheapest || cost.lt(cheapest.cost)) cheapest = { id: upgrade.id, cost };
	}
	return cheapest?.id ?? null;
}
