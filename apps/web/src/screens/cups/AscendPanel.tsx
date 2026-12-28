import type { Content } from '@cscremental/content';
import { canAscend, RENOWN_PER_CIRCUIT, renownOnAscend, type GameState } from '@cscremental/sim';
import { useFormat } from '../../ui/use-format.ts';
import { missingForAscension } from './ascension.ts';

interface Props {
	state: GameState;
	content: Content;
	onAscend: () => void;
}

export function AscendPanel({ state, content, onAscend }: Props) {
	const { amount } = useFormat();
	const { renown } = state.permanent;
	const mayAscend = canAscend(state, content);
	return (
		<section className="panel" aria-labelledby="cups-ascend-title">
			<header className="cups-heading">
				<h2 id="cups-ascend-title">Ascension</h2>
				{renown.gt(0) && <p className="muted number">{amount(renown)} Renown</p>}
			</header>
			{mayAscend ? (
				<>
					<p>
						Ascending now pays{' '}
						<strong className="number">{amount(renownOnAscend(state, content))} Renown</strong>.
					</p>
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
				</>
			)}
		</section>
	);
}
