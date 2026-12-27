import { serializeNum, type RunState } from '@cscremental/sim';
import { z } from 'zod';
import type { Migration, Section } from '../section.ts';
import { amount, count, perSeat, seat, slot } from './fields.ts';

/** Adds circuits, cups and the team, all as at the start of a run. Money and upgrades stay. */
const addTeamAndCups: Migration = (data) => ({
	...(data as object),
	sourceLevels: {},
	startCircuit: 1,
	circuit: 1,
	circuitStartTick: 0,
	cupsWon: 0,
	activeCup: null,
	casesBought: 0,
	recruits: { entry: null, support: null, rifler: null, sniper: null, leader: null },
	offers: { entry: [], support: [], rifler: [], sniper: [], leader: [] },
	player: { seat: 'leader', isIn: true },
});

const offer = z.object({ aliasId: z.string(), favouriteSlot: slot, traitId: z.string() });
const recruit = offer.extend({
	caliber: z.number().nonnegative(),
	trainingLevel: z.int().positive(),
});

export const runSection: Section<RunState> = {
	name: 'run',
	migrations: [addTeamAndCups],
	schema: z.object({
		tick: count,
		money: amount,
		upgradeLevels: z.record(z.string(), count),
		sourceLevels: z.record(z.string(), count),
		startCircuit: z.int().positive(),
		circuit: z.int().positive(),
		circuitStartTick: count,
		cupsWon: count,
		activeCup: z.object({ elapsedTicks: count }).nullable(),
		casesBought: count,
		recruits: perSeat(recruit.nullable()),
		offers: perSeat(z.array(offer)),
		player: z.object({ seat, isIn: z.boolean() }),
	}),
	encode: (run) => ({ ...run, money: serializeNum(run.money) }),
};
