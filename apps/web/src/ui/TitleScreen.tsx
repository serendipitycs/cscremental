import { Logo } from './Icon.tsx';
import { NOTICE } from './notice.ts';
import { RangeArt } from './RangeArt.tsx';
import './title.css';

export function TitleScreen({ onPlay }: { onPlay: () => void }) {
	return (
		<main className="title-screen">
			<RangeArt />
			<div className="title-content">
				<Logo />
				<h1>Cscremental</h1>
				<p className="title-tagline">An incremental game that starts with your aim</p>
				<button type="button" className="primary title-play" autoFocus onClick={onPlay}>
					Play
				</button>
			</div>
			<p className="title-notice">{NOTICE}</p>
		</main>
	);
}
