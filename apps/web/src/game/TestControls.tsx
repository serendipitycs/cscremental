import { useState, useSyncExternalStore } from 'react';
import type { FastForward } from './fast-forward.ts';
import type { GameSession } from './session.ts';
import './test-controls.css';

const SPEEDS = [1, 10, 100];
const SKIPS = [
	{ label: '1 min', seconds: 60 },
	{ label: '10 min', seconds: 10 * 60 },
	{ label: '1 hour', seconds: 60 * 60 },
];

interface Props {
	session: GameSession;
	fastForward: FastForward;
}

/** Speed and skip buttons for development. `main.tsx` leaves them out of production builds. */
export function TestControls({ session, fastForward }: Props) {
	const { stopped } = useSyncExternalStore(session.subscribe, session.getSnapshot);
	const [speed, setSpeed] = useState(1);
	const [autoAim, setAutoAim] = useState(false);

	if (stopped) return null;

	return (
		<aside className="test-controls" aria-label="Test controls">
			<div role="group" aria-label="Speed">
				<span>Speed</span>
				{SPEEDS.map((option) => (
					<button
						key={option}
						type="button"
						aria-pressed={option === speed}
						onClick={() => {
							fastForward.setSpeed(option);
							setSpeed(option);
						}}
					>
						{option}×
					</button>
				))}
			</div>
			<div role="group" aria-label="Skip">
				<span>Skip</span>
				{SKIPS.map(({ label, seconds }) => (
					<button key={label} type="button" onClick={() => fastForward.skip(seconds)}>
						{label}
					</button>
				))}
			</div>
			<button
				type="button"
				aria-pressed={autoAim}
				onClick={() => {
					fastForward.setAutoAim(!autoAim);
					setAutoAim(!autoAim);
				}}
			>
				Auto-aim
			</button>
		</aside>
	);
}
