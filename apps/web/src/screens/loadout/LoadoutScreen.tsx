import type { Rarity } from '@cscremental/content';
import { itemPower, openSlots, type GameState } from '@cscremental/sim';
import { memo, useMemo, useState } from 'react';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { Board } from './Board.tsx';
import { buildCollection, type Place } from './collection.ts';
import { Details } from './Details.tsx';
import { countChangedSlots, refusalText } from './equip.ts';
import { Inventory } from './Inventory.tsx';
import { Ranks } from './Ranks.tsx';
import { SlotDetails } from './SlotDetails.tsx';
import { SpareChoice } from './SpareChoice.tsx';
import { Spares } from './Spares.tsx';
import { StackDetails } from './StackDetails.tsx';
import './loadout.css';

/** What the player opened. Stacks go by key, because their copies can change while one is open. */
export type Selection =
	| { readonly kind: 'slot'; readonly place: Place }
	| { readonly kind: 'stack'; readonly key: string }
	| { readonly kind: 'spares'; readonly rarity: Rarity };

export interface PartProps {
	readonly state: GameState;
	readonly content: ScreenProps['content'];
	readonly dispatch: ScreenProps['dispatch'];
}

/** The state changes ten times a second, but almost never in a way that this screen shows. */
function showsTheSame(a: ScreenProps, b: ScreenProps): boolean {
	const before = a.snapshot.state;
	const after = b.snapshot.state;
	return (
		a.content === b.content &&
		before.permanent.inventory === after.permanent.inventory &&
		before.permanent.loadouts === after.permanent.loadouts &&
		before.permanent.spares === after.permanent.spares &&
		before.permanent.treeLevels === after.permanent.treeLevels &&
		before.run.recruits === after.run.recruits &&
		before.run.player === after.run.player &&
		before.run.cupsWon === after.run.cupsWon &&
		before.run.circuit === after.run.circuit
	);
}

export const LoadoutScreen = memo(function LoadoutScreen({
	snapshot,
	content,
	dispatch,
}: ScreenProps) {
	const { state } = snapshot;
	const { inventory, loadouts } = state.permanent;
	const { multiplier } = useFormat();
	const [selection, setSelection] = useState<Selection | null>(null);
	const [message, setMessage] = useState('');
	const collection = useMemo(
		() => buildCollection({ inventory, loadouts }, content, openSlots(state, content)),
		[inventory, loadouts, content, state],
	);
	const part: PartProps = { state, content, dispatch };

	const equipBest = (seat: Place['seat'] | null) => {
		const result = dispatch({ type: 'equipBest', seat });
		if (!result.ok) {
			setMessage(refusalText(result.reason));
			return;
		}
		const changed = countChangedSlots(
			loadouts,
			result.state.permanent.loadouts,
			openSlots(state, content),
		);
		if (changed === 0) setMessage('Already the best you have.');
		else setMessage(changed === 1 ? 'Changed 1 slot.' : `Changed ${changed} slots.`);
	};

	return (
		<div className="loadout">
			<section className="panel loadout-team">
				<header className="loadout-summary">
					<p>
						<span className="label">Items multiply income by</span>
						<span className="amount">{multiplier(itemPower(state, content))}</span>
					</p>
					<button type="button" className="primary" onClick={() => equipBest(null)}>
						Equip best
					</button>
					<p className="muted" role="status">
						{message || 'Slots you don’t pin are filled for you.'}
					</p>
				</header>
				<Board
					{...part}
					collection={collection}
					selected={selection?.kind === 'slot' ? selection.place : null}
					onSelect={(place) => setSelection({ kind: 'slot', place })}
					onEquipBest={equipBest}
				/>
			</section>

			<div className="loadout-side">
				{selection ? (
					<Details selection={selection} onClose={() => setSelection(null)}>
						{selection.kind === 'slot' && (
							<SlotDetails
								{...part}
								place={selection.place}
								collection={collection}
								onSelect={setSelection}
							/>
						)}
						{selection.kind === 'stack' && (
							<StackDetails
								{...part}
								stackKey={selection.key}
								collection={collection}
								onSelect={setSelection}
							/>
						)}
						{selection.kind === 'spares' && (
							<SpareChoice {...part} rarity={selection.rarity} onSelect={setSelection} />
						)}
					</Details>
				) : null}
				<div className="loadout-overview" data-covered={selection !== null}>
					<Ranks {...part} collection={collection} />
					<Spares {...part} onSelect={setSelection} />
				</div>
			</div>

			<Inventory
				stacks={collection.stacks}
				content={content}
				selectedKey={selection?.kind === 'stack' ? selection.key : null}
				onSelect={(key) => setSelection({ kind: 'stack', key })}
			/>
		</div>
	);
}, showsTheSame);
