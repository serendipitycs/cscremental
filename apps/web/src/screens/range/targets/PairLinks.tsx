import type { Target } from '@cscremental/sim';

/** A line between the halves of each pair, while both still stand. */
export function PairLinks({ targets }: { targets: readonly Target[] }) {
	return targets.map((target) => {
		const partner = targets.find(({ id }) => id === target.partnerId);
		// Both halves name each other, so only the first one draws the line.
		if (!partner || partner.id < target.id) return null;
		const { body } = target;
		return (
			<path
				key={target.id}
				className="target-link"
				d={`M${body.x} ${body.y}L${partner.body.x} ${partner.body.y}`}
			/>
		);
	});
}
