import type { ReactNode } from 'react';

interface Props {
	title: string;
	text: string;
	action: string;
	onAction: () => void;
	children?: ReactNode;
}

/** Shown instead of the game when it can't run in this tab. */
export function MessageScreen({ title, text, action, onAction, children }: Props) {
	return (
		<main className="recovery panel">
			<h1>{title}</h1>
			<p>{text}</p>
			<div className="row">
				<button type="button" className="primary" onClick={onAction}>
					{action}
				</button>
			</div>
			{children}
		</main>
	);
}
