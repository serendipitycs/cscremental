import type { Content } from '@cscremental/content';
import type { GameState } from '@cscremental/sim';
import type { Ref } from 'react';
import { PriceButton } from '../../ui/PriceButton.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { BRANCHES } from './layout.ts';
import { describeEffects, levelText, type NodeInfo } from './node-info.ts';
import { nodeIcon, TreeIcon } from './TreeIcon.tsx';

interface Props {
	readonly ref: Ref<HTMLDivElement>;
	readonly info: NodeInfo;
	readonly state: GameState;
	readonly content: Content;
	readonly onBuy: () => void;
	/** Escape, to go back to the tree. */
	readonly onLeave: () => void;
	readonly onShowNode: (nodeId: string) => void;
}

/** Everything about the selected node, and the only place to buy it. */
export function NodePanel(props: Props) {
	const { ref, info, state, content, onBuy, onLeave, onShowNode } = props;
	const { amount, multiplier } = useFormat();
	const { node, level, maxLevel, price, missing, status } = info;
	const { renown } = state.permanent;
	const branchName = (id: string) => BRANCHES.find((branch) => branch.id === id)?.name;
	const effects = describeEffects(info, state, content, multiplier);

	return (
		<section
			className="panel tree-panel"
			aria-label="Selected node"
			ref={ref}
			onKeyDown={(event) => {
				if (event.key === 'Escape') onLeave();
				// Holding Enter on a card moves here, and must not go on to spend Renown.
				if (event.key === 'Enter' && event.repeat) event.preventDefault();
			}}
		>
			<header>
				<TreeIcon name={nodeIcon(node)} />
				<h2>{node.name}</h2>
				<p className="muted">{levelText(info) ?? branchName(node.branch)}</p>
			</header>

			<p>{node.description}</p>

			{status === 'locked' && (
				<div className="tree-missing">
					<p className="muted">Buy first:</p>
					{missing.map(({ id, name, branch }) => (
						<button key={id} type="button" onClick={() => onShowNode(id)}>
							{name}
							{branch !== node.branch && ` (${branchName(branch)})`}
						</button>
					))}
				</div>
			)}

			<div className="tree-buy">
				<div>
					{effects.length > 0 && (
						<dl>
							{effects.map(({ label, now, next }, index) => (
								<div key={index}>
									<dt className="muted">{label}</dt>
									<dd className="number">
										{now !== null && (
											<span>
												<span className="visually-hidden">Now </span>
												{now}
											</span>
										)}
										{now !== null && next !== null && <span aria-hidden="true"> → </span>}
										{next !== null && (
											<span className="tree-next">
												<span className="visually-hidden">
													{level > 0 ? ' next level ' : 'Gives '}
												</span>
												{next}
											</span>
										)}
									</dd>
								</div>
							))}
						</dl>
					)}
					{status === 'too-expensive' && (
						<p className="muted">
							<span className="number">{amount(price.sub(renown))}</span> more Renown needed
						</p>
					)}
				</div>
				{status === 'max-level' ? (
					<p className="tree-owned">
						<TreeIcon name="check" />
						{maxLevel === 1 ? 'Owned' : 'Highest level'}
					</p>
				) : (
					<PriceButton
						action={level > 0 ? `Buy the next level of ${node.name}` : `Buy ${node.name}`}
						price={amount(price)}
						note="Renown"
						disabled={status !== 'affordable'}
						onClick={onBuy}
					/>
				)}
			</div>

			<p className="tree-keys muted">
				<kbd>Arrow keys</kbd> move, <kbd>Enter</kbd> goes to the price, <kbd>Esc</kbd> goes back.
			</p>
		</section>
	);
}
