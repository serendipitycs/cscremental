import type { Content } from '@cscremental/content';
import { formatWait } from '@cscremental/format';
import { awayLimitSeconds, awayShare, type GameState } from '@cscremental/sim';
import { useEffect, useRef } from 'react';
import type { TimeAway } from '../../game/session.ts';
import { useFormat } from '../../ui/use-format.ts';
import { coachPurchases, joinList } from './coach-spent.ts';
import './away.css';

interface Props {
	timeAway: TimeAway;
	state: GameState;
	content: Content;
	onClose: () => void;
}

/** The welcome-back summary. It opens over every page, so it isn't registered as a screen. */
export function AwaySummary({ timeAway, state, content, onClose }: Props) {
	const { amount } = useFormat();
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		if (!dialog.current?.open) dialog.current?.showModal();
	}, []);
	useEffect(() => {
		// The page behind can't be clicked, but the range would still hear its keys.
		const keepKeys = (event: KeyboardEvent) => event.stopPropagation();
		window.addEventListener('keydown', keepKeys, true);
		return () => window.removeEventListener('keydown', keepKeys, true);
	}, []);

	const { awaySeconds, paidSeconds, money, since } = timeAway;
	const share = Math.round(awayShare(state, content) * 1000) / 10;
	const bought = coachPurchases(since, state, content, money);
	return (
		<dialog ref={dialog} className="away-summary" aria-labelledby="away-title" onClose={onClose}>
			<h2 id="away-title">Welcome back</h2>
			<div className="away-money">
				<p className="label">Your team earned</p>
				<p className="amount">+{amount(money)}</p>
			</div>
			<dl>
				<div>
					<dt>Time away</dt>
					<dd className="number">{formatWait(awaySeconds)}</dd>
				</div>
				<div>
					<dt>Time paid</dt>
					<dd className="number">{formatWait(paidSeconds)}</dd>
				</div>
				<div>
					<dt>Pay while away</dt>
					<dd className="number">{share}% of team income</dd>
				</div>
			</dl>
			{paidSeconds < awaySeconds && (
				<p className="muted">
					Your team stops earning after {formatWait(awayLimitSeconds(state, content))} away.
				</p>
			)}
			{bought.length > 0 && (
				<p className="away-coach">The Coach already spent some of this on {joinList(bought)}.</p>
			)}
			<button type="button" className="primary" autoFocus onClick={() => dialog.current?.close()}>
				Continue
			</button>
		</dialog>
	);
}
