import {
	copyPower,
	MAX_STARS,
	num,
	openSlots,
	wearBand,
	type OwnedCopy,
	type Stars,
} from '@cscremental/sim';
import { useState } from 'react';
import { useFormat } from '../../ui/use-format.ts';
import { stackKey as keyOf, type Collection, type Stack } from './collection.ts';
import { planCombines, wearAfter } from './combine.ts';
import { refusalText } from './equip.ts';
import { Glyph } from './Glyph.tsx';
import { ItemHeading } from './ItemHeading.tsx';
import type { PartProps, Selection } from './LoadoutScreen.tsx';
import { seatName } from './names.ts';
import { wearText } from './wear.ts';

/** Rows added at a time. A stack can hold thousands of copies. */
const PAGE = 40;

interface Props extends PartProps {
	readonly stackKey: string;
	readonly collection: Collection;
	readonly onSelect: (selection: Selection) => void;
}

export function StackDetails(props: Props) {
	const stack = props.collection.stacks.find(({ key }) => key === props.stackKey);
	if (!stack) {
		return (
			<>
				<h2>No copies left</h2>
				<p className="muted">They were all combined or turned into spare copies.</p>
			</>
		);
	}
	return <OpenStack key={stack.key} {...props} stack={stack} />;
}

function OpenStack({
	state,
	content,
	dispatch,
	collection,
	stack,
	onSelect,
}: Props & { stack: Stack }) {
	const { multiplier } = useFormat();
	const [message, setMessage] = useState('');
	const { item, stars, copies, best } = stack;
	const plan = planCombines(copies, collection.places);
	const [next] = plan;
	const nextStars = (stars + 1) as Stars;
	const slotOpen = openSlots(state, content).includes(item.slot);
	const powerAt = (level: Stars) => multiplier(num(copyPower({ ...best, stars: level }, content)));

	const made = (count: number) => `Made ${count === 1 ? 'one' : count} with ${nextStars} stars.`;
	const combine = (times: number) => {
		let done = 0;
		for (const [target, second, third] of plan.slice(0, times)) {
			const copyIds = [target.id, second.id, third.id] as const;
			const result = dispatch({ type: 'combineCopies', copyIds });
			if (!result.ok) {
				setMessage(`${done > 0 ? `${made(done)} ` : ''}${refusalText(result.reason)}`);
				return;
			}
			done++;
		}
		setMessage(made(done));
		// Nothing is left to look at here, so follow the copies to where they went.
		if (done * 3 === copies.length) onSelect({ kind: 'stack', key: keyOf(item.id, nextStars) });
	};

	return (
		<>
			<ItemHeading item={item} stars={stars}>
				{slotOpen ? (
					<p className="number">{powerAt(stars)}</p>
				) : (
					<p className="muted">This slot is locked, so the item doesn’t multiply income yet.</p>
				)}
			</ItemHeading>
			<p className="muted">{item.description}</p>

			<div className="loadout-combine">
				<h3>Combine</h3>
				{stars === MAX_STARS ? (
					<p className="muted">{MAX_STARS} stars is the most an item can have.</p>
				) : next ? (
					<>
						<p className="muted">
							Three copies make one with {nextStars} stars
							{slotOpen ? (
								<>
									: {powerAt(stars)} becomes {powerAt(nextStars)}
								</>
							) : null}
							. It keeps the best wear, {wearText(wearAfter(next))}.
						</p>
						<div className="row">
							<button type="button" className="primary" onClick={() => combine(1)}>
								Combine 3
							</button>
							{plan.length > 1 && (
								<button type="button" onClick={() => combine(plan.length)}>
									Combine all ({plan.length} times)
								</button>
							)}
						</div>
					</>
				) : (
					<p className="muted">
						Three copies make one with {nextStars} stars. Locked copies and those in a loadout
						aren’t used up.
					</p>
				)}
				<p role="status" className="loadout-message">
					{message}
				</p>
			</div>

			<Copies
				state={state}
				content={content}
				dispatch={dispatch}
				copies={copies}
				places={collection.places}
				onRefused={setMessage}
			/>
		</>
	);
}

interface CopiesProps extends Pick<PartProps, 'state' | 'content' | 'dispatch'> {
	readonly copies: readonly OwnedCopy[];
	readonly places: Collection['places'];
	readonly onRefused: (text: string) => void;
}

function Copies({ state, content, dispatch, copies, places, onRefused }: CopiesProps) {
	const open = openSlots(state, content);
	const [shown, setShown] = useState(PAGE);
	const sorted = copies.toSorted(
		(a, b) => Number(places.has(b.id)) - Number(places.has(a.id)) || a.wear - b.wear,
	);
	return (
		<>
			<h3>
				{copies.length === 1 ? '1 copy' : `${copies.length} copies`}{' '}
				<span className="muted">by wear</span>
			</h3>
			<ul className="loadout-copies">
				{sorted.slice(0, shown).map((copy) => {
					const place = places.get(copy.id);
					const setLocked = () => {
						const command = { type: 'setCopyLocked', copyId: copy.id } as const;
						const result = dispatch({ ...command, locked: !copy.locked });
						if (!result.ok) onRefused(refusalText(result.reason));
					};
					return (
						<li key={copy.id}>
							<span className="number">{wearText(copy.wear)}</span>
							<span className="muted">
								{wearBand(copy.wear)}
								{place &&
									(open.includes(place.slot)
										? ` · used by ${seatName(content, place.seat)}`
										: ` · slot locked on ${seatName(content, place.seat)}`)}
							</span>
							<button
								type="button"
								aria-label={`Lock copy ${wearText(copy.wear)}`}
								aria-pressed={copy.locked}
								onClick={setLocked}
							>
								<Glyph name={copy.locked ? 'locked' : 'unlocked'} />
							</button>
						</li>
					);
				})}
			</ul>
			{sorted.length > shown && (
				<button type="button" onClick={() => setShown(shown + PAGE)}>
					Show more ({sorted.length - shown} left)
				</button>
			)}
			<p className="muted">A locked copy is never combined or turned into a spare.</p>
		</>
	);
}
