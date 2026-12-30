import type { MouseEvent } from 'react';

interface Props {
	/** What the button does, for screen readers, such as "Buy Grip". */
	action: string;
	price: string;
	/** The second line, such as "Buy" or "ready in 40s". */
	note: string | null;
	disabled: boolean;
	onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function PriceButton({ action, price, note, disabled, onClick }: Props) {
	return (
		<button type="button" className="price-button" disabled={disabled} onClick={onClick}>
			<span className="visually-hidden">{action}: </span>
			<span className="number">{price}</span>
			<small>{note ?? '\u00a0'}</small>
		</button>
	);
}
