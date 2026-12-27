import { useState } from 'react';
import { exportSave, type SaveError, type SaveStorage } from '@cscremental/save';

interface Props {
	error: SaveError;
	storage: SaveStorage;
}

/** Shown instead of the game when a save can't be read. Nothing is overwritten from here. */
export function RecoveryScreen({ error, storage }: Props) {
	const [exported, setExported] = useState('');

	const showExport = async () => setExported(exportSave((await storage.read()) ?? ''));
	const deleteSave = async () => {
		if (!window.confirm('Delete this save? This erases all progress.')) return;
		// If another tab changed the save in the meantime, it stays, and reloading shows it.
		await storage.clear().catch(() => undefined);
		window.location.reload();
	};

	return (
		<main className="recovery panel">
			<h1>Your save could not be loaded</h1>
			<p>
				{error.code === 'too-new'
					? 'It was made by a newer version of the game. Reload the page to get the latest version.'
					: 'It looks damaged. Copy it somewhere safe before you delete it.'}
			</p>
			<p className="muted">{error.message}</p>
			<div className="row">
				<button type="button" onClick={() => window.location.reload()}>
					Reload
				</button>
				<button type="button" onClick={() => void showExport()}>
					Show save text
				</button>
				<button type="button" className="danger" onClick={() => void deleteSave()}>
					Delete save
				</button>
			</div>
			{exported && <textarea aria-label="Save text" readOnly rows={6} value={exported} />}
		</main>
	);
}
