import { useState } from 'react';
import type { GameSession } from './game/session.ts';

interface Props {
	session: GameSession;
	savedAt: number | null;
	saveError: string | null;
}

export function SavePanel({ session, savedAt, saveError }: Props) {
	const [text, setText] = useState('');
	const [message, setMessage] = useState('');

	const importSave = async () => {
		if (!window.confirm('Import this save? It replaces your current progress.')) return;
		try {
			await session.importText(text);
			setMessage('Save imported.');
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		}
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
			</div>
			<p role="status">{message}</p>
		</section>
	);
}
