import { renownOnAscend } from '@cscremental/sim';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { cardForKey, type CardPosition } from './arrow-keys.ts';
import { BranchMap } from './BranchMap.tsx';
import { layoutTree, type BranchLayout } from './layout.ts';
import { describeNode, levelText, suggestNode, type NodeInfo } from './node-info.ts';
import { NodePanel } from './NodePanel.tsx';
import { TreeIcon } from './TreeIcon.tsx';
import './tree.css';

export function TreeScreen({ snapshot, content, dispatch }: ScreenProps) {
	const { state } = snapshot;
	const { whole } = useFormat();
	const branches = useMemo(() => layoutTree(content.tree), [content]);
	const infos = new Map(
		branches.flatMap(({ nodes }) =>
			nodes.map(({ node }) => [node.id, describeNode(state, content, node)] as const),
		),
	);
	const infosOf = (branch: BranchLayout) => branch.nodes.map(({ node }) => infos.get(node.id)!);

	const [selectedId, setSelectedId] = useState(() => suggestNode([...infos.values()])?.node.id);
	const [announcement, setAnnouncement] = useState('');
	const mapsRef = useRef<HTMLDivElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	const focusAfterRender = useRef<'card' | 'card-unless-buyable' | null>(null);
	const shownId = useRef(selectedId);

	const selected = selectedId === undefined ? undefined : infos.get(selectedId);
	const canBuy = selected?.status === 'affordable';

	const cards = () => [
		...(mapsRef.current?.querySelectorAll<HTMLButtonElement>('button[data-node]') ?? []),
	];
	const findCard = (id: string | undefined) => cards().find((card) => card.dataset.node === id);
	const focusCard = (id: string | undefined) => findCard(id)?.focus();

	useLayoutEffect(() => {
		const request = focusAfterRender.current;
		focusAfterRender.current = null;
		// A buy button that turns off or goes away would drop the keyboard focus.
		if (request === 'card' || (request === 'card-unless-buyable' && !canBuy)) focusCard(selectedId);

		if (shownId.current === selectedId) return;
		shownId.current = selectedId;
		// On a phone, the docked panel can grow over the card that was just tapped.
		const panelHeight = `${panelRef.current?.offsetHeight ?? 0}px`;
		mapsRef.current?.style.setProperty('--panel-height', panelHeight);
		findCard(selectedId)?.scrollIntoView({ block: 'nearest' });
	});

	if (!selected) {
		return (
			<p>
				You have {whole(state.permanent.renown)} Renown. There is nothing to spend it on yet, and it
				stays with you for good.
			</p>
		);
	}

	const buy = () => {
		const { node, level } = selected;
		const result = dispatch({ type: 'buyNode', nodeId: node.id });
		if (result.ok) focusAfterRender.current = 'card-unless-buyable';
		if (!result.ok) setAnnouncement(`${node.name} can't be bought right now.`);
		else if (selected.maxLevel === 1) setAnnouncement(`${node.name} bought.`);
		else setAnnouncement(`${node.name} bought. ${levelText({ ...selected, level: level + 1 })}.`);
	};

	const select = (id: string) => {
		if (id === selectedId) return;
		setSelectedId(id);
		setAnnouncement('');
	};

	const moveFocus = (event: KeyboardEvent) => {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const positions = cards().flatMap((card): CardPosition[] => {
			// A phone shows one branch and hides the others.
			if (card.getClientRects().length === 0) return [];
			const { x, y } = card.getBoundingClientRect();
			return [{ id: card.dataset.node!, branch: card.dataset.branch!, x, y }];
		});
		const next = cardForKey(event.key, selected.node.id, positions);
		if (next) focusCard(next.id);
		// Also at the edge of the tree, so that the page doesn't scroll away from it.
		if (next || event.key.startsWith('Arrow')) event.preventDefault();
	};

	const gain = renownOnAscend(state, content);
	return (
		<div className="tree-frame">
			<div className="tree">
				<div className="tree-top">
					<p className="tree-renown">
						<TreeIcon name="renown" />
						<span className="amount" data-testid="renown">
							{whole(state.permanent.renown)}
						</span>{' '}
						<span className="label">Renown</span>
					</p>
					<p className="muted">
						{gain.gt(0) ? (
							<>
								Ascending now pays <span className="number">+{whole(gain)}</span>
							</>
						) : (
							'You earn Renown each time you ascend.'
						)}
					</p>
				</div>

				<div className="tree-branches" role="group" aria-label="Branches">
					{branches.map((branch) => (
						<BranchButton
							key={branch.id}
							branch={branch}
							infos={infosOf(branch)}
							active={branch.id === selected.node.branch}
							onSelect={select}
						/>
					))}
				</div>

				<div className="tree-maps" ref={mapsRef} onKeyDown={moveFocus}>
					{branches.map((branch) => (
						<BranchMap
							key={branch.id}
							branch={branch}
							infos={infos}
							selectedId={selected.node.id}
							onSelect={select}
							onConfirm={() =>
								panelRef.current?.querySelector<HTMLElement>('.price-button:enabled')?.focus()
							}
						/>
					))}
				</div>

				<NodePanel
					ref={panelRef}
					info={selected}
					state={state}
					content={content}
					onBuy={buy}
					onLeave={() => focusCard(selected.node.id)}
					onShowNode={(id) => {
						// Its branch may be hidden until the next render.
						focusAfterRender.current = 'card';
						select(id);
					}}
				/>
				<p className="visually-hidden" role="status">
					{announcement}
				</p>
			</div>
		</div>
	);
}

interface BranchButtonProps {
	readonly branch: BranchLayout;
	readonly infos: readonly NodeInfo[];
	readonly active: boolean;
	readonly onSelect: (nodeId: string) => void;
}

/** Only narrow screens show these, because they have room for one branch. */
function BranchButton({ branch, infos, active, onSelect }: BranchButtonProps) {
	const affordable = infos.filter(({ status }) => status === 'affordable').length;
	return (
		<button
			type="button"
			aria-pressed={active}
			onClick={() => {
				const node = suggestNode(infos)?.node;
				if (node && !active) onSelect(node.id);
			}}
		>
			<TreeIcon name={branch.id} />
			<span>{branch.name}</span>
			{affordable > 0 && (
				<span className="tree-count number">
					{affordable}
					<span className="visually-hidden"> you can buy</span>
				</span>
			)}
		</button>
	);
}
