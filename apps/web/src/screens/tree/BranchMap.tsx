import type { CSSProperties } from 'react';
import { useFormat } from '../../ui/use-format.ts';
import { CARD_HEIGHT, COLUMNS, ROW_HEIGHT, type BranchLayout, type PlacedNode } from './layout.ts';
import { levelText, type NodeInfo } from './node-info.ts';
import { nodeIcon, TreeIcon } from './TreeIcon.tsx';

interface Props {
	readonly branch: BranchLayout;
	readonly infos: ReadonlyMap<string, NodeInfo>;
	readonly selectedId: string;
	readonly onSelect: (nodeId: string) => void;
	/** Enter or Space on a card. */
	readonly onConfirm: () => void;
}

/** One branch: its cards, and behind them the lines from each node to those it requires. */
export function BranchMap({ branch, infos, selectedId, onSelect, onConfirm }: Props) {
	const height = branch.rows * ROW_HEIGHT - (ROW_HEIGHT - CARD_HEIGHT);
	const active = branch.nodes.some(({ node }) => node.id === selectedId);
	return (
		<section className="tree-branch" data-active={active} aria-label={`${branch.name} branch`}>
			<h2>
				<TreeIcon name={branch.id} />
				{branch.name}
			</h2>
			<div className="tree-map" style={{ height: `${height}rem` }}>
				<svg viewBox={`0 0 ${COLUMNS} ${height}`} preserveAspectRatio="none" aria-hidden="true">
					{branch.links.map(({ from, to, path }) => (
						<path
							key={`${from}/${to}`}
							d={path}
							data-status={infos.get(to)?.status}
							data-selected={to === selectedId}
						/>
					))}
				</svg>
				{branch.nodes.map((placed) => (
					<NodeCard
						key={placed.node.id}
						placed={placed}
						info={infos.get(placed.node.id)!}
						selected={placed.node.id === selectedId}
						onSelect={onSelect}
						onConfirm={onConfirm}
					/>
				))}
			</div>
		</section>
	);
}

interface NodeCardProps {
	readonly placed: PlacedNode;
	readonly info: NodeInfo;
	readonly selected: boolean;
	readonly onSelect: (nodeId: string) => void;
	readonly onConfirm: () => void;
}

function NodeCard({ placed, info, selected, onSelect, onConfirm }: NodeCardProps) {
	const { amount } = useFormat();
	const { node, level, maxLevel, price, status } = info;
	const position: CSSProperties = {
		top: `${placed.row * ROW_HEIGHT}rem`,
		left: `${(placed.x / COLUMNS) * 100}%`,
		width: `${100 / COLUMNS}%`,
		height: `${CARD_HEIGHT}rem`,
	};
	return (
		<div className="tree-cell" style={position}>
			<button
				type="button"
				className="tree-node"
				data-node={node.id}
				data-branch={node.branch}
				data-status={status}
				aria-pressed={selected}
				aria-label={[node.name, levelText(info), statusText()].filter(Boolean).join(', ')}
				tabIndex={selected ? 0 : -1}
				onFocus={() => onSelect(node.id)}
				onClick={(event) => {
					// Safari doesn't focus a button that is clicked.
					onSelect(node.id);
					// The keyboard also clicks, but without a click count.
					if (event.detail === 0) onConfirm();
				}}
			>
				<span className="tree-node-top">
					<TreeIcon name={nodeIcon(node)} />
					{maxLevel > 1 && (
						<span className="number">{maxLevel === Infinity ? level : `${level}/${maxLevel}`}</span>
					)}
				</span>
				<span className="tree-node-name">{node.name}</span>
				<span className="tree-node-price number">
					{status === 'max-level' ? (
						<>
							<TreeIcon name="check" />
							{maxLevel === 1 ? 'Owned' : 'Max'}
						</>
					) : (
						<>
							<TreeIcon name={status === 'locked' ? 'lock' : 'renown'} />
							{amount(price)}
						</>
					)}
				</span>
			</button>
		</div>
	);

	function statusText(): string {
		switch (status) {
			case 'max-level':
				return maxLevel === 1 ? 'owned' : 'highest level';
			case 'locked':
				return `locked, costs ${amount(price)} Renown`;
			case 'too-expensive':
				return `costs ${amount(price)} Renown, not enough yet`;
			case 'affordable':
				return `costs ${amount(price)} Renown, you can buy it`;
		}
	}
}
