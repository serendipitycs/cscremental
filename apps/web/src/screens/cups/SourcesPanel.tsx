import type { Content } from '@cscremental/content';
import { formatReadyIn } from '@cscremental/format';
import { countOf, incomePerSecond, openSources, type GameState, type Num } from '@cscremental/sim';
import { useState } from 'react';
import { Choice } from '../../ui/Choice.tsx';
import { PriceButton } from '../../ui/PriceButton.tsx';
import type { ScreenProps } from '../../ui/screens.ts';
import { useFormat } from '../../ui/use-format.ts';
import { sourceOffer } from './sources.ts';
import type { TrainingAmount } from './training.ts';

const AMOUNTS = [
	{ value: '1', label: '1' },
	{ value: '10', label: '10' },
	{ value: 'max', label: 'Max' },
] as const;

interface Props {
	state: GameState;
	content: Content;
	dispatch: ScreenProps['dispatch'];
}

/** The income sources of the endless circuits. Hidden until the first of them opens. */
export function SourcesPanel({ state, content, dispatch }: Props) {
	const [levels, setLevels] = useState<TrainingAmount>('1');
	const sources = openSources(state, content);
	if (sources.length === 0) return null;

	const { team, focus } = incomePerSecond(state, content);
	const perSecond = team.add(focus);
	return (
		<section className="panel cups-training" aria-labelledby="cups-sources-title">
			<header>
				<h2 id="cups-sources-title">Circuit sources</h2>
				<Choice
					label="Source levels at once"
					value={levels}
					options={AMOUNTS}
					onChange={setLevels}
				/>
			</header>
			<p className="muted">
				Each circuit opens a source priced for that level. Only the newest ones are for sale.
			</p>
			<ul>
				{sources.toReversed().map((circuit) => (
					<li key={circuit}>
						<SourceRow {...{ state, content, dispatch, circuit, levels, perSecond }} />
					</li>
				))}
			</ul>
		</section>
	);
}

interface RowProps extends Props {
	circuit: number;
	levels: TrainingAmount;
	perSecond: Num;
}

function SourceRow(props: RowProps) {
	const { state, content, dispatch, circuit, levels, perSecond } = props;
	const { amount } = useFormat();
	const { money } = state.run;
	const owned = countOf(state.run.sourceLevels, String(circuit));
	const offer = sourceOffer(state, content, circuit, levels);
	const affordable = offer !== null && money.gte(offer.price);
	return (
		<>
			<div className="cups-recruit">
				<h3>Circuit {circuit}</h3>
				<p>
					<span className="number">Level {owned}</span>
					{offer?.gain.gt(0) && (
						<span className="number cups-gain"> +{amount(offer.gain)} per second</span>
					)}
				</p>
			</div>
			{offer && (
				<PriceButton
					action={`Buy Circuit ${circuit} source`}
					price={amount(offer.price)}
					note={
						affordable
							? `+${offer.levels} ${offer.levels === 1 ? 'level' : 'levels'}`
							: formatReadyIn({ price: offer.price, money, perSecond })
					}
					disabled={!affordable}
					onClick={() =>
						dispatch({
							type: 'buySource',
							circuit,
							levels: levels === 'max' ? 'max' : offer.levels,
						})
					}
				/>
			)}
		</>
	);
}
