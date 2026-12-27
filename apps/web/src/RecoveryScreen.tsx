import { useCallback, useState } from 'react';
import {
	exportSave,
	listUsableBackups,
	restoreBackup,
	type Backup,
	type SaveError,
	type SaveStorage,
} from '@cscremental/save';
import { RestoreButtons } from './SavePanel.tsx';

interface Props {
	error: SaveError;
	storage: SaveStorage;
	now: () => number;
}

const EXPLANATIONS: Partial<Record<SaveError['code'], string>> = {
	'too-new':
		'It was made by a newer version of the game. Reload the page to get the latest version.',
	'no-backup':
		'The game must upgrade it, but found no room for a backup. Free some browser storage, then reload.',
};

/** Shown instead of the game when a save can't be read. Nothing is overwritten without asking. */
export function RecoveryScreen({ error, storage, now }: Props) {
	const [exported, setExported] = useState('');
	const [restoreError, setRestoreError] = useState('');

	const showExport = async () => setExported(exportSave((await storage.read()) ?? ''));
	const deleteSave = async () => {
		if (!window.confirm('Delete this save? This erases all progress.')) return;
		// If another tab changed the save in the meantime, it stays, and reloading shows it.
		await storage.clear().catch(() => undefined);
		window.location.reload();
	};

	const listBackups = useCallback(() => listUsableBackups(storage), [storage]);
	const restore = async (backup: Backup) => {
		try {
			await restoreBackup(storage, backup, now());
			window.location.reload();
		} catch (failure) {
			setRestoreError(failure instanceof Error ? failure.message : String(failure));
		}
	};

	return (
		<main className="recovery panel">
			<h1>Your save could not be loaded</h1>
			<p>
				{EXPLANATIONS[error.code] ??
					'It looks damaged. Copy it somewhere safe before you delete it.'}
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
				<RestoreButtons listBackups={listBackups} onRestore={restore} />
			</div>
			{restoreError && (
				<p className="error" role="alert">
					{restoreError}
				</p>
			)}
			{exported && <textarea aria-label="Save text" readOnly rows={6} value={exported} />}
		</main>
	);
}
