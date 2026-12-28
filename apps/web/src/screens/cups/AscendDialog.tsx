import type { Content } from '@cscremental/content';
import { formatWait } from '@cscremental/format';
import {
	RENOWN_PER_CIRCUIT,
	runningTourCup,
	TICKS_PER_SECOND,
	type GameState,
} from '@cscremental/sim';
import { useEffect, useRef, useState } from 'react';
import { useFormat } from '../../ui/use-format.ts';
import { tourCupName } from '../tours/tour-text.ts';
import {
	ascensionSummary,
	firstAscensionOpens,
	payoutProgress,
	type AscensionLine,
} from './ascension.ts';

interface Props {
	state: GameState;
	content: Content;
	/** Returns false when the game refused. */
	onConfirm: () => boolean;
	onCancel: () => void;
}

/** Shows what ascending costs and pays, with the numbers of this moment, before it happens. */
export function AscendDialog({ state, content, onConfirm, onCancel }: Props) {
	const format = useFormat();
	const { whole } = format;
	const dialog = useRef<HTMLDialogElement>(null);
	const [refused, setRefused] = useState(false);
	const { lost, kept, renown, fullRenown, circuit, renownAfter } = ascensionSummary(
		state,
		content,
		format,
	);
	const opens = firstAscensionOpens(state, content);
	const progress = payoutProgress(state);
	const tourCup = runningTourCup(state, content);

	useEffect(() => {
		if (!dialog.current?.open) dialog.current?.showModal();
	}, []);

	return (
		<dialog
			ref={dialog}
			className="cups-dialog"
			aria-labelledby="cups-dialog-title"
			onClose={onCancel}
		>
			<div className="cups-dialog-body">
				<h2 id="cups-dialog-title">Ascend and start a new run?</h2>
				{tourCup && (
					<section className="cups-warning">
						<h3>{tourCupName(content, tourCup.seasonId)} is still running</h3>
						<p>
							Ascending now ends it without a win. It finishes in{' '}
							{formatWait((tourCup.ticks - tourCup.elapsedTicks) / TICKS_PER_SECOND)}.
						</p>
					</section>
				)}
				<section className="cups-pays">
					<h3>You get</h3>
					<p className="amount">+{whole(renown)} Renown</p>
					{progress && (
						<p>
							{progress.startsIn
								? `Too early for Renown: this run starts to pay in ${progress.startsIn}. `
								: 'Waiting pays more. '}
							This circuit pays {whole(fullRenown)} Renown after another {progress.fullIn} of play.
						</p>
					)}
					<p className="muted">
						{RENOWN_PER_CIRCUIT} for each circuit number, and you finished Circuit {circuit}.
						{progress && renown.gt(0) && ' You get part of it now.'} You go from{' '}
						{whole(state.permanent.renown)} to {whole(renownAfter)} Renown.
					</p>
					{opens && <p>{opens}</p>}
					<p className="muted">All five seats open at once, and signing the new team is free.</p>
				</section>
				<div className="cups-dialog-lists">
					<section className="cups-lost">
						<h3>You lose</h3>
						<Lines lines={lost} />
					</section>
					<section className="cups-kept">
						<h3>You keep</h3>
						<Lines lines={kept} />
					</section>
				</div>
			</div>
			<footer>
				<p className={refused ? 'error' : 'muted'} role={refused ? 'alert' : undefined}>
					{refused ? 'That didn’t work, and nothing changed.' : 'This can’t be undone.'}
				</p>
				{/* Closing it this way gives the focus back to the button that opened it. */}
				<button type="button" onClick={() => dialog.current?.close()}>
					Not yet
				</button>
				<button type="button" className="primary" onClick={() => setRefused(!onConfirm())}>
					{renown.gt(0) ? `Ascend for ${whole(renown)} Renown` : 'Ascend without Renown'}
				</button>
			</footer>
		</dialog>
	);
}

function Lines({ lines }: { lines: readonly AscensionLine[] }) {
	return (
		<dl>
			{lines.map(({ label, detail }) => (
				<div key={label}>
					<dt>{label}</dt>
					<dd className="muted">{detail}</dd>
				</div>
			))}
		</dl>
	);
}
