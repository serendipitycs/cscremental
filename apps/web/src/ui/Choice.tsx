import { useId } from 'react';

interface Props<Value extends string> {
	label: string;
	description?: string;
	value: Value;
	options: readonly { readonly value: Value; readonly label: string }[];
	onChange: (value: Value) => void;
}

/** A row of options with exactly one chosen. */
export function Choice<Value extends string>(props: Props<Value>) {
	const { label, description, value, options, onChange } = props;
	const name = useId();
	return (
		<fieldset className="choice">
			<legend>{label}</legend>
			{description !== undefined && <p className="muted">{description}</p>}
			<div className="choice-options">
				{options.map((option) => (
					<label key={option.value}>
						<input
							type="radio"
							name={name}
							checked={option.value === value}
							onChange={() => onChange(option.value)}
						/>
						<span>{option.label}</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}
