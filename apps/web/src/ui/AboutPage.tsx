import { NOTICE } from './notice.ts';

export function AboutPage() {
	return (
		<section className="panel prose">
			<p>
				CSCREMENTAL is an incremental browser game inspired by CS2. All item names and art are
				original.
			</p>
			<p>{NOTICE}</p>
			<p className="muted">
				Your progress is stored in this browser. Clearing its site data deletes the game, so export
				your save in <a href="#settings">Settings</a> now and then.
			</p>
			<p className="muted">The Saira typeface is used under the SIL Open Font License 1.1.</p>
		</section>
	);
}
