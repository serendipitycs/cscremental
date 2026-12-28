import type { Content } from '@cscremental/content';
import {
	canAscend,
	fullRenownOnAscend,
	RENOWN_BUILD_UP,
	RENOWN_PER_CIRCUIT,
	renownOnAscend,
	type GameState,
} from '@cscremental/sim';
import { Meter } from '../../ui/Meter.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { missingForAscension, payoutProgress } from './ascension.ts';

interface Props {
	state: GameState;
	content: Content;
	onAscend: () => void;
}

export function AscendPanel({ state, content, onAscend }: Props) {
	const { amount } = useFormat();
	const { renown } = state.permanent;
	const mayAscend = canAscend(state, content);
	const pays = renownOnAscend(state, content);
	const progress = payoutProgress(state);
	const buildUp = progress && (
		<>
			<Meter label="Renown payout" value={progress.share} text={`full in ${progress.fullIn}`} />
			<p className="muted">
				{mayAscend && `${amount(fullRenownOnAscend(state, content))} Renown when full. `}
				{progress.startsIn
					? `The payout starts to grow in ${progress.startsIn} and is full after ${RENOWN_BUILD_UP.fullSeconds / 60} minutes of play.`
					: 'The payout grows while you play.'}
			</p>
		</>
	);
	return (
		<section className="panel" aria-labelledby="cups-ascend-title">
			<header className="cups-heading">
				<h2 id="cups-ascend-title">Ascension</h2>
				{renown.gt(0) && <p className="muted number">{amount(renown)} Renown</p>}
			</header>
			{mayAscend ? (
				<>
					{pays.gt(0) ? (
						<p>
							Ascending now pays <strong className="number">{amount(pays)} Renown</strong>.
						</p>
					) : (
						<p>Ascending pays no Renown yet, because this run is too short.</p>
					)}
					{buildUp}
					<button type="button" onClick={onAscend}>
						See what you lose and keep
					</button>
				</>
			) : (
				<>
					<p>{missingForAscension(state, content)}</p>
					<p className="muted">
						You start over with a new team and get {RENOWN_PER_CIRCUIT} Renown for each circuit
						number you reached. Renown stays for good.
					</p>
					{buildUp}
				</>
			)}
		</section>
	);
}
