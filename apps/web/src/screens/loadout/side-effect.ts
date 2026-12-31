import type { Modifier } from '@cscremental/content';

const NAMES: Readonly<Record<Modifier['stat'], string>> = {
	hitPay: 'pay per hit',
	fireRate: 'fire rate',
	focusGain: 'Focus gain',
	rangeCases: 'extra cases from aiming',
	income: 'income',
	startingIncome: 'income at the start of a run',
	caliberGain: 'Caliber per cup',
	cupFee: 'cup prices',
	cupTime: 'cup time',
	caseLuck: 'chance of rare drops',
	awayIncome: 'income while the game is closed',
	awayHours: 'hours of closed-game income',
	extraTargets: 'targets on the range',
	headHitbox: 'headshot area',
	bonusBots: 'bonus bots',
};

/** Such as "−5% cup prices". Side effects are fixed and small, so a plain number is enough. */
export function sideEffectText({ stat, op, value }: Modifier): string {
	const amount = Number(value);
	const change = op === 'multiply' ? Math.round((amount - 1) * 1000) / 10 : amount;
	const sign = change < 0 ? '−' : '+';
	return `${sign}${Math.abs(change)}${op === 'multiply' ? '%' : ''} ${NAMES[stat]}`;
}
