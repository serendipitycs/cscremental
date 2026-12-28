import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Backup } from '@cscremental/save';
import type { GameSession } from './game/session.ts';

interface Props {
	session: GameSession;
	savedAt: number | null;
	saveError: string | null;
}

interface RestoreProps {
	/** Must stay the same function between renders. */
	listBackups: () => Promise<Backup[]>;
	onRestore: (backup: Backup) => Promise<void>;
}

/** One button for each backup. Usually there are none. */
export function RestoreButtons({ listBackups, onRestore }: RestoreProps) {
	const [backups, setBackups] = useState<Backup[]>([]);
	useEffect(() => void listBackups().then(setBackups), [listBackups]);

	return backups.map((backup) => {
		const date = new Date(backup.savedAt).toLocaleString();
		const restore = async () => {
			const question = `Restore the backup from ${date}? Your current save is kept as a backup.`;
			if (!window.confirm(question)) return;
			await onRestore(backup);
			setBackups(await listBackups());
		};
		return (
			<button
				key={`${backup.versions} ${backup.keptAt}`}
				type="button"
				onClick={() => void restore()}
			>
				Restore backup from {date}
			</button>
		);
	});
}

export function SavePanel({ session, savedAt, saveError }: Props) {
	const [text, setText] = useState('');
	const [message, setMessage] = useState('');
	const [selectExport, setSelectExport] = useState(false);
	const area = useRef<HTMLTextAreaElement>(null);

	useLayoutEffect(() => {
		if (!selectExport) return;
		area.current?.focus();
		area.current?.select();
	}, [selectExport, text]);

	const replaceSave = async (replace: () => Promise<void>, done: string) => {
		try {
			await replace();
			setMessage(done);
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		}
	};
	const importSave = async () => {
		if (!window.confirm('Import this save? It replaces your current progress.')) return;
		await replaceSave(() => session.importText(text), 'Save imported.');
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
				ref={area}
				id="save-text"
				rows={4}
				spellCheck={false}
				placeholder="Export to fill this in, or paste a save to import"
				value={text}
				onChange={(event) => {
					setSelectExport(false);
					setText(event.target.value);
				}}
			/>
			<div className="row">
				<button type="button" onClick={() => void session.save()}>
					Save now
				</button>
				<button
					type="button"
					onClick={() => {
						setText(session.exportText());
						setSelectExport(true);
						setMessage('Copy the text to keep it.');
					}}
				>
					Export
				</button>
				<button
					type="button"
					disabled={text.trim() === ''}
					onClick={() => {
						area.current?.focus();
						area.current?.select();
						void navigator.clipboard.writeText(text).then(
							() => setMessage('Copied.'),
							() => setMessage('Copy the selected text.'),
						);
					}}
				>
					Copy
				</button>
				<button type="button" disabled={text.trim() === ''} onClick={() => void importSave()}>
					Import
				</button>
				<button type="button" className="danger" onClick={() => void startOver()}>
					Start over
				</button>
				<RestoreButtons
					listBackups={session.listBackups}
					onRestore={(backup) =>
						replaceSave(() => session.restoreBackup(backup), 'Backup restored.')
					}
				/>
			</div>
			<p role="status">{message}</p>
		</section>
	);
}
