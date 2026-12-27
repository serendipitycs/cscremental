import { num, type Num } from '@cscremental/sim';

/** Writes a non-negative amount as text. It must work for any exponent, far beyond 1e308. */
export type Notation = (value: Num) => string;

const SUFFIXES = ['', 'K', 'M', 'B', 'T'];
/** From here on the exponent itself is shortened, such as e1.23M. */
const LONG_EXPONENT = 1_000_000;

/** 1.23K up to 999T, then 4.56e78, then e1.23M. */
const standardNotation: Notation = (value) =>
	threeDigits(value, standardNotation, (digits, exponent) => {
		const suffix = SUFFIXES[Math.floor(exponent / 3)];
		return suffix === undefined
			? `${placePoint(digits, 0)}e${exponent}`
			: placePoint(digits, exponent % 3) + suffix;
	});

/** Like standard, but 1.00aa follows 999T, then ab, and aaa follows zz. */
const letterNotation: Notation = (value) =>
	threeDigits(value, letterNotation, (digits, exponent) => {
		const group = Math.floor(exponent / 3);
		return placePoint(digits, exponent % 3) + (SUFFIXES[group] ?? letters(group - SUFFIXES.length));
	});

/** The notations a player can choose from. A setting can store the key. */
export const notations = { standard: standardNotation, letters: letterNotation };
export type NotationName = keyof typeof notations;

/**
 * Rounds before picking the suffix, so 999,999 becomes 1.00M rather than 1000K. Trailing zeros stay,
 * so the text keeps its width while a number counts up.
 */
function threeDigits(
	value: Num,
	notation: Notation,
	write: (digits: string, exponent: number) => string,
): string {
	if (value.eq(0)) return '0';
	if (value.lt(1)) return value.toNumber().toFixed(2);

	// 1.025 * 100 is 102.49999999999999, so drop the float noise or 1,025 would read 1.02K.
	const rounded = Math.round(Number((value.mantissa * 100).toPrecision(12)));
	const carried = rounded >= 1000;
	const exponent = value.exponent + (carried ? 1 : 0);
	if (exponent >= LONG_EXPONENT) return `e${notation(num(exponent))}`;
	return write(carried ? '100' : String(rounded), exponent);
}

/** Puts a decimal point after the first digit plus `shift` more: 123 becomes 1.23, 12.3 or 123. */
function placePoint(digits: string, shift: number): string {
	const whole = digits.slice(0, shift + 1);
	const fraction = digits.slice(shift + 1);
	return fraction === '' ? whole : `${whole}.${fraction}`;
}

/** Counts aa, ab, up to zz, then aaa and so on. */
function letters(index: number): string {
	let length = 2;
	let rest = index;
	while (rest >= 26 ** length) {
		rest -= 26 ** length;
		length += 1;
	}
	let text = '';
	for (let i = 0; i < length; i += 1) {
		text = String.fromCharCode(97 + (rest % 26)) + text;
		rest = Math.floor(rest / 26);
	}
	return text;
}
