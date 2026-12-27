import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadBundledContent } from '@cscremental/content/bundled';
import { BrowserStorage, SaveError } from '@cscremental/save';
import { App } from './App.tsx';
import { startClock } from './game/clock.ts';
import { GameSession } from './game/session.ts';
import { RecoveryScreen } from './RecoveryScreen.tsx';
import './styles.css';

const root = createRoot(document.getElementById('root')!);
const storage = new BrowserStorage(window.localStorage);

try {
	const session = await GameSession.open({
		content: loadBundledContent(),
		storage,
		now: Date.now,
		createSeed: () => crypto.randomUUID(),
	});
	startClock(session);
	root.render(
		<StrictMode>
			<App session={session} />
		</StrictMode>,
	);
} catch (error) {
	if (!(error instanceof SaveError)) throw error;
	root.render(
		<StrictMode>
			<RecoveryScreen error={error} storage={storage} />
		</StrictMode>,
	);
}
