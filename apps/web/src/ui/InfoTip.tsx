import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

interface Props {
	/** What the button is about, for screen readers, such as "About Steady Grip". */
	readonly label: string;
	/** The picture on the button. Defaults to an information mark. */
	readonly icon?: ReactNode;
	/** Opens the note toward the left, for a tip that sits on the right of a phone. */
	readonly align?: 'start' | 'end';
	readonly children: ReactNode;
}

const INFO_MARK = (
	<svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
		<circle cx="12" cy="12" r="9" />
		<path d="M12 11v5.5M12 7.5h.01" />
	</svg>
);

/**
 * An icon that hides a longer explanation. Hover, focus and a tap all open it, so a phone can read it
 * too. The text stays in the page for screen readers even while the tip is closed.
 */
export function InfoTip({ label, icon = INFO_MARK, align = 'start', children }: Props) {
	const id = useId();
	const root = useRef<HTMLSpanElement>(null);
	const [pinned, setPinned] = useState(false);

	useEffect(() => {
		if (!pinned) return;
		const close = (event: PointerEvent) => {
			if (!root.current?.contains(event.target as Node)) setPinned(false);
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') setPinned(false);
		};
		document.addEventListener('pointerdown', close);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('pointerdown', close);
			document.removeEventListener('keydown', onKey);
		};
	}, [pinned]);

	return (
		<span
			ref={root}
			className={['info-tip', align === 'end' ? 'info-tip-end' : '', pinned ? 'is-open' : '']
				.filter(Boolean)
				.join(' ')}
		>
			<button
				type="button"
				className="info-tip-button"
				aria-label={label}
				aria-describedby={id}
				aria-expanded={pinned}
				onClick={() => setPinned((open) => !open)}
			>
				{icon}
			</button>
			<span className="info-tip-body" id={id} role="tooltip">
				{children}
			</span>
		</span>
	);
}
