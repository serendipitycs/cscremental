import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import type { GameSession } from './game/session.ts';
import { OtherTabScreen } from './OtherTabScreen.tsx';
import { useSettings } from './ui/settings.ts';
import { Shell } from './ui/Shell.tsx';
import { rememberTitleSeen, wasTitleSeen } from './ui/title-seen.ts';
import { TitleScreen } from './ui/TitleScreen.tsx';

export function App({ session, onPlayHere }: { session: GameSession; onPlayHere: () => void }) {
	const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
	const [titleSeen, setTitleSeen] = useState(wasTitleSeen);
	const { textSize, motion } = useSettings();

	useLayoutEffect(() => {
		document.documentElement.dataset.textSize = textSize;
		document.documentElement.dataset.motion = motion;
	}, [textSize, motion]);

	if (snapshot.stopped) {
		const unsavedText = snapshot.saveError === null ? undefined : session.exportText();
		return <OtherTabScreen onPlayHere={onPlayHere} unsavedText={unsavedText} />;
	}
	if (!titleSeen) {
		return (
			<TitleScreen
				onPlay={() => {
					rememberTitleSeen();
					setTitleSeen(true);
				}}
			/>
		);
	}
	return <Shell session={session} snapshot={snapshot} />;
}
