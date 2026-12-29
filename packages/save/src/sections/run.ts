import { serializeNum, type RunState } from '@cscremental/sim';
import { z } from 'zod';
import type { Migration, Section } from '../section.ts';
import { amount, count, offer, perSeat, seat, squadJob } from './fields.ts';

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

/** Adds the Tour cup and what the later unlocks keep for one run, all unused. */
const addTourCupAndUnlocks: Migration = (data) => ({
	...(data as object),
	tourCup: null,
	tourCupsWon: 0,
	squad: null,
	maps: { pairs: [], chosen: null },
	rival: null,
	graduateSeat: null,
});

const recruit = offer.extend({
	caliber: z.number().nonnegative(),
	trainingLevel: z.int().positive(),
});

export const runSection: Section<RunState> = {
	name: 'run',
	migrations: [addTeamAndCups, addTourCupAndUnlocks],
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
		tourCup: z.object({ seasonId: z.string(), elapsedTicks: count }).nullable(),
		tourCupsWon: count,
		squad: z
			.object({
				recruits: z.array(offer).max(5),
				job: squadJob,
			})
			.nullable()
			.refine(
				(squad) =>
					squad === null ||
					new Set(squad.recruits.map(({ aliasId }) => aliasId)).size === squad.recruits.length,
				'a squad recruit is listed twice',
			),
		maps: z.object({
			pairs: z.array(z.tuple([z.string(), z.string()])),
			chosen: z.string().nullable(),
		}),
		rival: z.object({ rivalId: z.string(), faced: z.boolean() }).nullable(),
		graduateSeat: seat.nullable(),
	}),
	encode: (run) => ({ ...run, money: serializeNum(run.money) }),
};
