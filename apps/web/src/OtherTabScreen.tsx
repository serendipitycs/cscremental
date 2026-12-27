import { useState } from 'react';
import { MessageScreen } from './MessageScreen.tsx';

const DISCARD_QUESTION =
	'Play here without your unsaved progress? The text on this page disappears, so copy it first.';

interface Props {
	onPlayHere: () => void;
	/** The save text of a game that stopped here and couldn't be saved. */
	unsavedText?: string | undefined;
}

export function OtherTabScreen({ onPlayHere, unsavedText }: Props) {
	const [switching, setSwitching] = useState(false);
	return (
		<MessageScreen
			title="Already open in another tab"
			text="Only one tab can play at a time. Playing here saves and stops the other one."
			action={switching ? 'Switching...' : 'Play here'}
			onAction={() => {
				if (switching) return;
				if (unsavedText !== undefined && !window.confirm(DISCARD_QUESTION)) return;
				setSwitching(true);
				onPlayHere();
			}}
		>
			{unsavedText !== undefined && (
				<>
					<p className="error" role="alert">
						Saving failed, so the other tab is missing your latest progress. To keep it, copy this
						text and import it there.
					</p>
					<textarea aria-label="Unsaved progress" readOnly rows={6} value={unsavedText} />
				</>
			)}
		</MessageScreen>
	);
}
