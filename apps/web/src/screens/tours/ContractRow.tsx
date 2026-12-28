import type { Contract } from '@cscremental/content';
import type { ReactNode } from 'react';
import { Meter } from '../../ui/Meter.tsx';
import { contractProgress, marksOf, marksText } from './tour-text.ts';

interface Props {
	readonly contract: Contract;
	readonly progress: number;
	/** A button for this contract. */
	readonly children?: ReactNode;
}

export function ContractRow({ contract, progress, children }: Props) {
	return (
		<div className="tours-contract">
			<div className="tours-contract-text">
				<h3 tabIndex={-1}>{contract.name}</h3>
				<p className="muted">{contract.description}</p>
			</div>
			<p className="tours-contract-pay number">+{marksText(marksOf(contract))}</p>
			<Meter {...contractProgress(contract, progress)} tone="team" />
			{children}
		</div>
	);
}
