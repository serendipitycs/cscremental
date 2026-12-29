import { num } from '@cscremental/sim';
import type { GameSession, Snapshot } from '../game/session.ts';
import { SavePanel } from '../SavePanel.tsx';
import { Choice } from './Choice.tsx';
import { settingsStore, useSettings } from './settings.ts';
import { useFormat } from './use-format.ts';

const SAMPLE_AMOUNT = num('4.56e16');

export function SettingsPage({ session, snapshot }: { session: GameSession; snapshot: Snapshot }) {
	const { notation, textSize, motion, volume } = useSettings();
	const { amount } = useFormat();
	return (
		<>
			<div className="columns">
				<section className="panel">
					<h2>Display</h2>
					<Choice
						label="Large numbers"
						description={`Example: ${amount(SAMPLE_AMOUNT)}`}
						value={notation}
						options={[
							{ value: 'standard', label: 'Exponents' },
							{ value: 'letters', label: 'Letters' },
						]}
						onChange={(value) => settingsStore.change({ notation: value })}
					/>
					<Choice
						label="Text size"
						value={textSize}
						options={[
							{ value: 'normal', label: 'Normal' },
							{ value: 'large', label: 'Large' },
						]}
						onChange={(value) => settingsStore.change({ textSize: value })}
					/>
					<Choice
						label="Motion"
						value={motion}
						options={[
							{ value: 'system', label: 'Same as device' },
							{ value: 'reduced', label: 'Reduced' },
						]}
						onChange={(value) => settingsStore.change({ motion: value })}
					/>
					<label className="volume">
						Volume
						<input
							type="range"
							min={0}
							max={100}
							value={Math.round(volume * 100)}
							onChange={(event) =>
								settingsStore.change({ volume: Number(event.target.value) / 100 })
							}
						/>
						<span className="number">{Math.round(volume * 100)}%</span>
					</label>
					<p className="muted">These stay on this device and aren&apos;t part of your save.</p>
				</section>
				<SavePanel session={session} savedAt={snapshot.savedAt} saveError={snapshot.saveError} />
			</div>
			<p className="muted">
				<a href="#about">About CSCREMENTAL</a>
			</p>
		</>
	);
}
