import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadBundledContent } from '@cscremental/content/bundled';
import { BrowserStorage, SaveError } from '@cscremental/save';
import { App } from './App.tsx';
import { startClock } from './game/clock.ts';
import { PlayingTab } from './game/playing-tab.ts';
import { GameSession } from './game/session.ts';
import { MessageScreen } from './MessageScreen.tsx';
import { OtherTabScreen } from './OtherTabScreen.tsx';
import { RecoveryScreen } from './RecoveryScreen.tsx';
import './styles.css';

const root = createRoot(document.getElementById('root')!);
const render = (screen: ReactNode) => root.render(<StrictMode>{screen}</StrictMode>);

/** Returns null when the browser blocks storage, because then even reading the property throws. */
function openStorage(): BrowserStorage | null {
	try {
		return new BrowserStorage(window.localStorage);
	} catch {
		return null;
	}
}

async function start(storage: BrowserStorage): Promise<void> {
	let session: GameSession | null = null;
	let stopClock = () => {};

	const tab = new PlayingTab({
		channel: new BroadcastChannel('cscremental/playing'),
		locks: navigator.locks,
		onStop: async () => {
			await session?.stop();
			if (!session) showOtherTab();
		},
	});

	const play = async () => {
		try {
			session = await GameSession.open({
				content: loadBundledContent(),
				storage,
				now: Date.now,
				// Unlike randomUUID, this also works on plain http.
				createSeed: () => crypto.getRandomValues(new Uint32Array(4)).join('-'),
			});
			const app = <App session={session} onPlayHere={() => void playHere()} />;
			// Vite removes this branch, and the files it imports, from production builds.
			if (import.meta.env.DEV) {
				const { FastForward } = await import('./game/fast-forward.ts');
				const { TestControls } = await import('./game/TestControls.tsx');
				const fastForward = new FastForward(session);
				stopClock = startClock(session, fastForward.passTime);
				render(
					<>
						<TestControls session={session} fastForward={fastForward} />
						{app}
					</>,
				);
			} else {
				stopClock = startClock(session);
				render(app);
			}
		} catch (error) {
			if (!(error instanceof SaveError)) throw error;
			render(<RecoveryScreen error={error} storage={storage} now={Date.now} />);
		}
	};
	const playHere = async () => {
		stopClock();
		session = null;
		await tab.takeOver();
		await play();
	};
	const showOtherTab = () => render(<OtherTabScreen onPlayHere={() => void playHere()} />);

	if (await tab.tryStart()) await play();
	else showOtherTab();
}

/** Development only: `/?sample=fullTeam` shows a sample state, so screens don't wait for rules. */
async function showSample(name: string): Promise<void> {
	const { openSample } = await import('./game/sample.ts');
	const session = await openSample(name, Date.now);
	startClock(session);
	render(<App session={session} onPlayHere={() => window.location.reload()} />);
}

const storage = openStorage();
const sample = new URLSearchParams(window.location.search).get('sample');
if (import.meta.env.DEV && sample !== null) {
	await showSample(sample);
} else if (storage) {
	await start(storage);
} else {
	render(
		<MessageScreen
			title="Your browser is blocking saves"
			text="The game keeps your progress in this browser. Allow this site to store data, then reload."
			action="Reload"
			onAction={() => window.location.reload()}
		/>,
	);
}
