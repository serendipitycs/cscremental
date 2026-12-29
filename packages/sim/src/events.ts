import type { AscendEvent } from './ascend/index.ts';
import type { AwayEvent } from './away/index.ts';
import type { CaseEvent } from './cases/index.ts';
import type { CircuitEvent } from './circuits/index.ts';
import type { CupEvent } from './cups/index.ts';
import type { ItemEvent } from './items/index.ts';
import type { RangeEvent } from './range/index.ts';
import type { RecruitEvent } from './recruits/index.ts';
import type { SquadEvent } from './squad/index.ts';
import type { TeamEvent } from './team/index.ts';
import type { TourEvent } from './tours/index.ts';
import type { TreeEvent } from './tree/index.ts';

/**
 * Something that happened, for other features to react to and screens to show. Each feature defines
 * its own. Events are never saved, so the state must already hold everything that matters later.
 */
export type GameEvent =
	| AscendEvent
	| AwayEvent
	| CaseEvent
	| CircuitEvent
	| CupEvent
	| ItemEvent
	| RangeEvent
	| RecruitEvent
	| SquadEvent
	| TeamEvent
	| TourEvent
	| TreeEvent;
