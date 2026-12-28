import type { ReactNode } from 'react';

export interface TargetLook {
	/** Sets the color of standard targets and plates. Pairs and runners keep theirs. */
	readonly className: string;
	/** Drawn on a body of radius 1, for every target with a body. */
	readonly body: ReactNode;
	/** Drawn on a plate of radius 1, below the marks that count its hits. */
	readonly plate: ReactNode;
}

const PLATE_CENTER = <circle className="look-center" r=".48" />;
const STAR =
	'M0-.5 .15-.35H.35V-.15L.5 0 .35 .15V.35H.15L0 .5-.15 .35H-.35V.15L-.5 0-.35-.15V-.35H-.15z';

/**
 * Looks for the bodies of targets. They only draw inside the normal outline, because a shot counts by
 * the target's circles and the outline shows where those are. Heads never change, and a body is about
 * as bright as the normal one, so the head stands out just as well without telling colors apart.
 */
export const TARGET_LOOKS: Readonly<Record<string, TargetLook>> = {
	'long-noon-target-clay': {
		className: 'look-clay',
		body: (
			<>
				<path className="look-dark" d="M-.98-.38H.98L1-.26H-1zM-.8.58H.8L.77.68H-.77z" />
				<path className="look-line-light" d="m-.8.3.2-.24.2.24.2-.24.2.24.2-.24.2.24.2-.24.2.24" />
				<path className="look-line-dark" d="m.3-.98-.12.24.18.16-.1.2" />
			</>
		),
		plate: (
			<>
				<circle className="look-line-dark" r=".86" />
				<circle className="look-line-light" r=".66" strokeDasharray=".2 .145" />
				{PLATE_CENTER}
				<path className="look-line-dark" d="m.62-.76-.12.24.16.14" />
			</>
		),
	},
	'long-noon-target-sack': {
		className: 'look-sack',
		body: (
			<>
				<path
					className="look-line-weave"
					d="M-.9-.3H.9M-.95-.05H.95M-.9.2H.9M-.84.45H.84M-.78.7H.78M-.6-.7V.8M-.3-.9V.94M0-.94V.94M.3-.9V.94M.6-.7V.8"
				/>
				<path className="look-light" d="M.1.12H.68V.64H.1z" />
				<path className="look-line-dark" d="M.1.12H.68V.64H.1z" strokeDasharray=".12 .09" />
				<path className="look-line-dark" d="M-.46-.78Q0-.6.46-.78" />
			</>
		),
		plate: (
			<>
				<path
					className="look-line-weave"
					d="M-.7-.6H.7M-.88-.35H.88M-.94 0H.94M-.88.35H.88M-.7.6H.7M-.6-.7V.7M-.35-.88V.88M0-.94V.94M.35-.88V.88M.6-.7V.7"
				/>
				<circle className="look-line-dark" r=".84" strokeDasharray=".14 .1" />
				{PLATE_CENTER}
			</>
		),
	},
	'long-noon-target-carpet': {
		className: 'look-carpet',
		body: (
			<>
				<path className="look-line-light" d="M-.86-.42H.86M-.72.66H.72" />
				<path className="look-light" d="M0-.3.5.12 0 .54-.5.12z" />
				<path className="look-dark" d="M0-.12.28.12 0 .36-.28.12z" />
				<path className="look-light" d="M-.74-.04-.6.12-.74.28-.88.12zM.74-.04.88.12.74.28.6.12z" />
				<path className="look-line-light" d="M-.3.76V.96M-.1.76V.96M.1.76V.96M.3.76V.96" />
			</>
		),
		plate: (
			<>
				<circle className="look-line-light" r=".84" strokeDasharray=".16 .104" />
				<circle className="look-line-light" r=".64" />
				{PLATE_CENTER}
			</>
		),
	},
	'long-noon-target-courtyard': {
		className: 'look-courtyard',
		body: (
			<>
				<path
					className="look-tile"
					d="M-.99-.5-.5-.8-.36-1H.36L.5-.8.99-.5 1-.34H-1zM-.76.72H.76L.74.78.4 1H-.4L-.74.78z"
				/>
				<path className="look-tile" d={STAR} transform="translate(0 .19) scale(1)" />
				<path className="look-light" d={STAR} transform="translate(0 .19) scale(.45)" />
				<path className="look-line-dark" d="M-1-.34H1M-.76.72H.76" />
			</>
		),
		plate: (
			<>
				<circle className="look-line-tile" r=".84" />
				<circle className="look-line-dark" r=".66" />
				{PLATE_CENTER}
			</>
		),
	},
};
