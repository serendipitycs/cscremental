import type { Contract } from '@cscremental/content';
import { TOURS } from '@cscremental/sim';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ScreenProps } from '../../ui/screens.ts';
import { ContractRow } from './ContractRow.tsx';
import type { TourProps } from './TourScreen.tsx';

type Props = TourProps & Pick<ScreenProps, 'dispatch'>;

export function DailyContracts({ content, tours, dispatch }: Props) {
	const list = useRef<HTMLUListElement>(null);
	const [message, setMessage] = useState('');
	const waiting = tours.contracts.flatMap(({ contractId, progress }) => {
		const contract = content.contracts.get(contractId);
		return contract ? [{ contract, progress }] : [];
	});

	const swap = (contract: Contract, index: number) => {
		// The button disappears with its contract, so the focus moves to the one in its place.
		const swapped = flushSync(() => {
			const result = dispatch({ type: 'swapContract', contractId: contract.id });
			setMessage(
				result.ok
					? `${contract.name} is swapped.`
					: 'There is nothing to swap it for right now. Your swap is still there.',
			);
			return result.ok;
		});
		if (swapped) list.current?.querySelectorAll('h3')[index]?.focus();
	};

	return (
		<section className="panel" aria-labelledby="tours-daily-title">
			<header className="tours-heading">
				<h2 id="tours-daily-title">Daily contracts</h2>
				<p className="muted number">
					{tours.contracts.length} of {TOURS.maxWaiting} places
				</p>
			</header>
			{waiting.length > 0 ? (
				<>
					<p className="muted">
						All of them advance at once.{' '}
						{tours.swapUsed
							? 'You used today’s swap, and get a new one tomorrow.'
							: 'You can swap one a day, and the new one never needs aiming.'}
					</p>
					<ul className="tours-contracts" ref={list}>
						{waiting.map(({ contract, progress }, index) => (
							<li key={contract.id}>
								<ContractRow contract={contract} progress={progress}>
									{!tours.swapUsed && (
										<button type="button" onClick={() => swap(contract, index)}>
											Swap<span className="visually-hidden"> {contract.name}</span>
										</button>
									)}
								</ContractRow>
							</li>
						))}
					</ul>
				</>
			) : (
				<p>You finished every contract.</p>
			)}
			<p className="tours-message" role="status">
				{message}
			</p>
			<p className="muted">{tomorrowText(TOURS.maxWaiting - tours.contracts.length)}</p>
		</section>
	);
}

function tomorrowText(free: number): string {
	if (free <= 0) return 'Your list is full. Finish some today to make room for new ones tomorrow.';
	const coming = Math.min(free, TOURS.contractsPerDay);
	return `${coming === 1 ? '1 new contract comes' : `${coming} new contracts come`} tomorrow.`;
}
