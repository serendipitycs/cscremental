import { useEffect, useMemo, useState } from 'react';
import {
	BrowserStorage,
	exportSave,
	listBackups,
	type Backup,
	type SaveStorage,
} from '@cscremental/save';
import type { GameSession } from './game/session.ts';

interface Props {
	session: GameSession;
	savedAt: number | null;
	saveError: string | null;
}

interface RestoreProps {
	storage: SaveStorage;
	onRestore: (backup: Backup) => Promise<void>;
}

/** One button for each backup that differs from the stored save. Usually there are none. */
export function RestoreButtons({ storage, onRestore }: RestoreProps) {
	const [backups, setBackups] = useState<Backup[]>([]);
	useEffect(() => {
		const load = async () => {
			const save = await storage.read();
			setBackups((await listBackups(storage)).filter(({ text }) => text !== save));
		};
		void load();
	}, [storage]);

	return backups.map((backup) => {
		const date = new Date(backup.savedAt).toLocaleString();
		const restore = () => {
			const question = `Restore the backup from ${date}? It replaces your current save.`;
			if (window.confirm(question)) void onRestore(backup);
		};
		return (
			<button key={backup.versions} type="button" onClick={restore}>
				Restore backup from {date}
			</button>
		);
	});
}

export function SavePanel({ session, savedAt, saveError }: Props) {
	const [text, setText] = useState('');
	const [message, setMessage] = useState('');
	// Only reads. The session keeps its own storage, which does all the writing.
	const storage = useMemo(() => new BrowserStorage(window.localStorage), []);

	const replaceSave = async (newText: string, done: string) => {
		try {
			await session.importText(newText);
			setMessage(done);
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		}
	};
	const importSave = async () => {
		if (!window.confirm('Import this save? It replaces your current progress.')) return;
		await replaceSave(text, 'Save imported.');
	};
	const startOver = async () => {
		if (!window.confirm('Start over? This erases all progress, including your inventory.')) return;
		await session.startOver();
		setMessage('Started over.');
	};

	return (
		<section className="panel">
			<h2>Save</h2>
			<p className="muted">
				{savedAt === null ? 'Not saved yet' : `Saved at ${new Date(savedAt).toLocaleTimeString()}`}
			</p>
			{saveError && (
				<p className="error" role="alert">
					Saving failed: {saveError}
				</p>
			)}
			<label htmlFor="save-text">Save text</label>
			<textarea
				id="save-text"
				rows={4}
				spellCheck={false}
				placeholder="Export to fill this in, or paste a save to import"
				value={text}
				onChange={(event) => setText(event.target.value)}
			/>
			<div className="row">
				<button type="button" onClick={() => void session.save()}>
					Save now
				</button>
				<button
					type="button"
					onClick={() => {
						setText(session.exportText());
						setMessage('Copy the text to keep it.');
					}}
				>
					Export
				</button>
				<button type="button" disabled={text.trim() === ''} onClick={() => void importSave()}>
					Import
				</button>
				<button type="button" className="danger" onClick={() => void startOver()}>
					Start over
				</button>
				<RestoreButtons
					storage={storage}
					onRestore={(backup) => replaceSave(exportSave(backup.text), 'Backup restored.')}
				/>
			</div>
			<p role="status">{message}</p>
		</section>
	);
}
