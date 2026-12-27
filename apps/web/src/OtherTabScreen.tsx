import { useState } from 'react';
import { MessageScreen } from './MessageScreen.tsx';

export function OtherTabScreen({ onPlayHere }: { onPlayHere: () => void }) {
	const [switching, setSwitching] = useState(false);
	return (
		<MessageScreen
			title="Already open in another tab"
			text="Only one tab can play at a time. Playing here saves and stops the other one."
			action={switching ? 'Switching...' : 'Play here'}
			onAction={() => {
				if (switching) return;
				setSwitching(true);
				onPlayHere();
			}}
		/>
	);
}
