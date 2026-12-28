import { RARITIES, SLOTS } from '@cscremental/content';
import { copyPower, wearBand } from '@cscremental/sim';
import { memo, useId, useState } from 'react';
import { ItemIcon } from '../../art/items/ItemIcon.tsx';
import { ItemTile } from '../../ui/ItemTile.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { viewStacks, type Show, type Sort, type Stack, type View } from './collection.ts';
import { copiesOfItems } from './count.ts';
import { Glyph } from './Glyph.tsx';
import { SLOT_NAMES } from './names.ts';
import { wearText } from './wear.ts';

const EVERYTHING: View = { slot: 'all', rarity: 'all', show: 'all', sort: 'rarity' };

const SHOW_NAMES: Readonly<Record<Show, string>> = {
	all: 'Everything',
	combinable: 'Can combine',
	loose: 'Not in a loadout',
	locked: 'Locked',
};
const SORT_NAMES: Readonly<Record<Sort, string>> = {
	rarity: 'Rarity',
	power: 'Income',
	wear: 'Best wear',
	count: 'Most copies',
};

interface Props {
	readonly stacks: readonly Stack[];
	readonly content: ScreenProps['content'];
	readonly selectedKey: string | null;
	readonly onSelect: (key: string) => void;
}

export function Inventory({ stacks, content, selectedKey, onSelect }: Props) {
	const [view, setView] = useState(EVERYTHING);
	const change = (part: Partial<View>) => setView({ ...view, ...part });
	const shown = viewStacks(stacks, view, ({ best }) => copyPower(best, content));
	const total = stacks.reduce((sum, { copies }) => sum + copies.length, 0);
	const isFiltered = view.slot !== 'all' || view.rarity !== 'all' || view.show !== 'all';
	return (
		<section className="panel loadout-inventory">
			<header>
				<h2>Inventory</h2>
				<p className="muted">
					{copiesOfItems(total, new Set(stacks.map(({ item }) => item.id)).size)}
				</p>
			</header>
			<div className="loadout-filters">
				<Select
					label="Slot"
					value={view.slot}
					options={[['all', 'All'], ...SLOTS.map((slot) => [slot, SLOT_NAMES[slot]] as const)]}
					onChange={(slot) => change({ slot })}
				/>
				<Select
					label="Rarity"
					value={view.rarity}
					options={[['all', 'All'], ...RARITIES.map((rarity) => [rarity, title(rarity)] as const)]}
					onChange={(rarity) => change({ rarity })}
				/>
				<Select
					label="Show"
					value={view.show}
					options={Object.entries(SHOW_NAMES) as [Show, string][]}
					onChange={(show) => change({ show })}
				/>
				<Select
					label="Sort by"
					value={view.sort}
					options={Object.entries(SORT_NAMES) as [Sort, string][]}
					onChange={(sort) => change({ sort })}
				/>
			</div>
			{shown.length > 0 ? (
				<ul className="item-grid" data-testid="stacks">
					{shown.map((stack) => (
						<StackTile
							key={stack.key}
							stack={stack}
							isSelected={stack.key === selectedKey}
							onSelect={onSelect}
						/>
					))}
				</ul>
			) : (
				<p className="muted">Nothing matches.</p>
			)}
			{isFiltered && (
				<button type="button" onClick={() => setView({ ...EVERYTHING, sort: view.sort })}>
					Show everything
				</button>
			)}
		</section>
	);
}

const title = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface TileProps {
	readonly stack: Stack;
	readonly isSelected: boolean;
	readonly onSelect: (key: string) => void;
}

const StackTile = memo(function StackTile({ stack, isSelected, onSelect }: TileProps) {
	const { key, item, stars, copies, best, worn, slotLocked, locked, combines } = stack;
	const inUse = worn - slotLocked;
	return (
		<li className="loadout-stack" data-selected={isSelected}>
			<ItemTile
				name={item.name}
				rarity={item.rarity}
				stars={stars}
				count={copies.length}
				art={<ItemIcon itemId={item.id} />}
				note={`${wearText(best.wear)} ${wearBand(best.wear)}`}
			/>
			<p className="loadout-stack-signs">
				{combines > 0 && <span className="loadout-ready">Combine</span>}
				{inUse > 0 && <span>{inUse} in use</span>}
				{slotLocked > 0 && (
					<span>{slotLocked === 1 ? 'Slot locked' : `${slotLocked} slot locked`}</span>
				)}
				{locked > 0 && (
					<span>
						<Glyph name="locked" /> {locked}
						<span className="visually-hidden"> locked</span>
					</span>
				)}
			</p>
			{/* Covers the tile, because a button can't contain its heading. */}
			<button type="button" aria-pressed={isSelected} onClick={() => onSelect(key)}>
				<span className="visually-hidden">
					Open {item.name}, {stars === 1 ? '1 star' : `${stars} stars`}
				</span>
			</button>
		</li>
	);
});

interface SelectProps<Value extends string> {
	readonly label: string;
	readonly value: Value;
	readonly options: readonly (readonly [Value, string])[];
	readonly onChange: (value: Value) => void;
}

function Select<Value extends string>({ label, value, options, onChange }: SelectProps<Value>) {
	const id = useId();
	return (
		<div>
			<label className="label" htmlFor={id}>
				{label}
			</label>
			<select id={id} value={value} onChange={(event) => onChange(event.target.value as Value)}>
				{options.map(([option, name]) => (
					<option key={option} value={option}>
						{name}
					</option>
				))}
			</select>
		</div>
	);
}
