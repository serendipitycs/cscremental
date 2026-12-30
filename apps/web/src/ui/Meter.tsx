import type { ReactNode } from 'react';

interface Props {
	label: string;
	/** From 0 to 1. */
	value: number;
	/** What the value means, such as "+35%" or "1m 20s left". */
	text: string;
	tone?: 'accent' | 'team';
	/** What was just added, shown for a moment beside the label. It takes no space of its own. */
	gain?: ReactNode;
}

/** A labelled progress bar for Focus, cup timers, Caliber and the like. */
export function Meter({ label, value, text, tone = 'accent', gain }: Props) {
	const share = Math.min(Math.max(value, 0), 1);
	return (
		<div className={`meter meter-${tone}`}>
			<span className="label meter-label">
				{label}
				{gain}
			</span>
			<span className="number">{text}</span>
			<div
				className="meter-track"
				role="progressbar"
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(share * 100)}
				aria-valuetext={text}
			>
				<div style={{ transform: `scaleX(${share})` }} />
			</div>
		</div>
	);
}
