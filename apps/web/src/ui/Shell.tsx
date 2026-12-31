import {
	circuitMultiplier,
	cupMultiplier,
	incomeMultiplier,
	incomePerSecond,
	seatIncome,
	sourceIncome,
	squadIncomeMultiplier,
} from '@cscremental/sim';
import { playGameSound, playReloadSounds, prepareSounds, unlockAudio } from '../game/sound.ts';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { GameSession, Snapshot } from '../game/session.ts';
import { AwaySummary } from '../screens/away/AwaySummary.tsx';
import { RangeCup } from '../screens/range/RangeCup.tsx';
import { CoachWaitBanner, usePlayerActivity } from '../screens/recruits/CoachWait.tsx';
import { AboutPage } from './AboutPage.tsx';
import { Icon, Logo, type IconName } from './Icon.tsx';
import { useRoute } from './route.ts';
import { openPlaces, PLACES, SCREENS, type OpenPlace, type ScreenProps } from './screens.ts';
import { SettingsPage } from './SettingsPage.tsx';
import { useFormat } from './use-format.ts';
import './shell.css';

const StyleGuide = import.meta.env.DEV
	? lazy(async () => ({ default: (await import('./StyleGuide.tsx')).StyleGuide }))
	: null;

/** In development, `?places=all` also shows the places that have no screen yet. */
const SHOW_ALL_PLACES =
	import.meta.env.DEV && new URLSearchParams(window.location.search).get('places') === 'all';

interface Link {
	readonly id: string;
	readonly name: string;
	readonly icon: IconName;
}

interface Page {
	readonly id: string;
	readonly title: string;
	readonly body: ReactNode;
	readonly fill?: boolean | undefined;
	readonly tabs?: OpenPlace;
	readonly tabId?: string;
}

/** Everything around a screen: the cash bar, the navigation and the page heading. */
export function Shell({ session, snapshot }: { session: GameSession; snapshot: Snapshot }) {
	const route = useRoute();
	const { content } = session;
	const { state, saveError, timeAway } = snapshot;
	usePlayerActivity(session);

	const places = SHOW_ALL_PLACES ? allPlaces(state) : openPlaces(SCREENS, state);
	const links: Link[] = places.map(({ id, name }) => ({ id, name, icon: id }));
	const extraLinks: Link[] = [
		...(StyleGuide ? [{ id: 'style', name: 'Style guide', icon: 'style' } as const] : []),
		{ id: 'settings', name: 'Settings', icon: 'settings' },
		{ id: 'about', name: 'About', icon: 'about' },
	];

	const screenProps: ScreenProps = {
		snapshot,
		content,
		dispatch: (command) => session.dispatch(command),
		subscribeToEvents: session.subscribeToEvents,
	};
	const page = findPage();
	const pageKey = `${page.id}/${page.tabId ?? ''}`;

	useEffect(() => {
		window.scrollTo(0, 0);
	}, [pageKey]);

	useEffect(
		() =>
			session.subscribeToEvents((event) => {
				playGameSound(event);
				for (const screen of SCREENS) screen.onEvent?.(event);
			}),
		[session],
	);

	useEffect(prepareSounds, []);

	useEffect(() => {
		let before = session.getSnapshot();
		return session.subscribe(() => {
			const after = session.getSnapshot();
			playReloadSounds(before, after);
			before = after;
		});
	}, [session]);

	useEffect(
		() =>
			session.subscribeToNewGame(() => {
				for (const screen of SCREENS) screen.onNewGame?.();
			}),
		[session],
	);

	return (
		<div className={links.length > 1 ? 'shell' : 'shell shell-single'} onPointerDown={unlockAudio}>
			<nav className="rail" aria-label="Main">
				<a className="brand" href="#" aria-label="CSCREMENTAL, start page">
					<Logo />
					<span>Cscremental</span>
				</a>
				<NavLinks links={links} current={page.id} className="places" />
				<NavLinks links={extraLinks} current={page.id} className="extras" />
			</nav>

			<CashBar snapshot={snapshot} session={session} />

			<main className={page.fill ? 'screen screen-fill' : 'screen'}>
				{saveError !== null && page.id !== 'settings' && (
					<p className="banner" role="alert">
						Your progress isn&apos;t being saved. <a href="#settings">Export it in Settings</a>
					</p>
				)}
				{page.tabId !== 'recruits' && <CoachWaitBanner state={state} />}
				<header className="screen-header">
					{extraLinks.some(({ id }) => id === page.id) && (
						<a className="back" href="#" aria-label="Back to the game">
							<Icon name="back" />
						</a>
					)}
					<h1>{page.title}</h1>
					{page.tabs && page.tabs.screens.length > 1 && (
						<nav className="tabs" aria-label={page.tabs.name}>
							{page.tabs.screens.map(({ id, title }) => (
								<a
									key={id}
									href={`#${page.id}/${id}`}
									aria-current={id === page.tabId ? 'page' : undefined}
								>
									{title}
								</a>
							))}
						</nav>
					)}
					{page.id === 'range' && (
						<div className="screen-header-extra">
							<RangeCup
								state={state}
								content={content}
								subscribeToEvents={session.subscribeToEvents}
							/>
						</div>
					)}
				</header>
				<Suspense>{page.body}</Suspense>
			</main>

			{timeAway && (
				<AwaySummary
					timeAway={timeAway}
					state={state}
					content={content}
					onClose={session.dismissTimeAway}
				/>
			)}
		</div>
	);

	function findPage(): Page {
		if (route.page === 'settings') {
			const body = <SettingsPage session={session} snapshot={snapshot} />;
			return { id: 'settings', title: 'Settings', body };
		}
		if (route.page === 'about') return { id: 'about', title: 'About', body: <AboutPage /> };
		if (route.page === 'style' && StyleGuide) {
			return { id: 'style', title: 'Style guide', body: <StyleGuide /> };
		}
		// An address can name a place that is still locked, so anything unknown opens the first one.
		const place = places.find(({ id }) => id === route.page) ?? places[0]!;
		const screen = place.screens.find(({ id }) => id === route.tab) ?? place.screens[0];
		if (!screen) return { id: place.id, title: place.name, body: <UnbuiltPlace id={place.id} /> };
		return {
			id: place.id,
			title: place.screens.length > 1 ? place.name : screen.title,
			body: <screen.Component key={screen.id} {...screenProps} />,
			fill: screen.fill,
			tabs: place,
			tabId: screen.id,
		};
	}
}

function CashBar({ session, snapshot }: { session: GameSession; snapshot: Snapshot }) {
	const { amount, multiplier } = useFormat();
	const { state } = snapshot;
	const { content } = session;
	const { team, focus } = incomePerSecond(state, content);
	const [open, setOpen] = useState(false);
	const sources = sourceIncome(state, content);
	const circuits = circuitMultiplier(state, content);
	return (
		<header className="cash-bar">
			<a className="brand" href="#" aria-label="CSCREMENTAL, start page">
				<Logo />
			</a>
			<p className="cash">
				<span className="label">Cash</span>
				<span className="amount" data-testid="money">
					{amount(state.run.money)}
				</span>
			</p>
			<div
				className="income"
				onMouseEnter={() => setOpen(true)}
				onMouseLeave={() => setOpen(false)}
			>
				<button
					type="button"
					className="income-toggle"
					aria-label="Income breakdown"
					aria-expanded={open}
					aria-controls="income-breakdown"
					onClick={() => setOpen((shown) => !shown)}
					onFocus={() => setOpen(true)}
					onBlur={() => setOpen(false)}
				>
					{/* No longer than the other label, so it fits on every phone. */}
					<span className="label">{focus.gt(0) ? 'Team + Focus / s' : 'Team per second'}</span>
					<span className="number">
						+{amount(team)}
						{focus.gt(0) && <span className="income-focus"> ({amount(focus)})</span>}
					</span>
				</button>
				{open && (
					<dl className="income-breakdown" id="income-breakdown">
						<div>
							<dt>Recruits</dt>
							<dd className="number">{amount(seatIncome(state, content))}</dd>
						</div>
						{sources.gt(0) && (
							<div>
								<dt>Circuit sources</dt>
								<dd className="number">+{amount(sources)}</dd>
							</div>
						)}
						<div>
							<dt>Cups won</dt>
							<dd className="number">{multiplier(cupMultiplier(state, content))}</dd>
						</div>
						{circuits.gt(1) && (
							<div>
								<dt>Circuits</dt>
								<dd className="number">{multiplier(circuits)}</dd>
							</div>
						)}
						<div>
							<dt>Items and bonuses</dt>
							<dd className="number">{multiplier(incomeMultiplier(state, content))}</dd>
						</div>
						{squadIncomeMultiplier(state, content).gt(1) && (
							<div>
								<dt>Second squad</dt>
								<dd className="number">{multiplier(squadIncomeMultiplier(state, content))}</dd>
							</div>
						)}
						{state.run.player.isIn && focus.gt(0) && (
							<div>
								<dt>Focus</dt>
								<dd className="number income-focus">({amount(focus)})</dd>
							</div>
						)}
					</dl>
				)}
			</div>
			<a className="icon-link" href="#settings" aria-label="Settings">
				<Icon name="settings" />
			</a>
		</header>
	);
}

function NavLinks(props: { links: readonly Link[]; current: string; className: string }) {
	const { links, current, className } = props;
	return (
		<ul className={className}>
			{links.map(({ id, name, icon }) => (
				<li key={id}>
					<a href={`#${id}`} aria-current={id === current ? 'page' : undefined}>
						<Icon name={icon} />
						<span>{name}</span>
					</a>
				</li>
			))}
		</ul>
	);
}

function allPlaces(state: Snapshot['state']): OpenPlace[] {
	const open = openPlaces(SCREENS, state);
	return PLACES.map((place) => open.find(({ id }) => id === place.id) ?? { ...place, screens: [] });
}

function UnbuiltPlace({ id }: { id: IconName }) {
	return (
		<section className="unbuilt">
			<Icon name={id} />
			<p>
				This place has no screen yet, so players don&apos;t see it. Add one in{' '}
				<code>src/screens</code>.
			</p>
		</section>
	);
}
