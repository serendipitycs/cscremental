import type { Num } from '@cscremental/sim';
import type { SimulationOptions, SimulationReport } from './simulate.ts';

/** Formats the report as Markdown, which reads well in a terminal and in a GitHub job summary. */
export function formatReport(report: SimulationReport, options: SimulationOptions): string {
	const { longestWait } = report;
	return [
		'## Balance simulation',
		'',
		`Seed \`${options.seed}\`, ${options.actionsPerSecond} manual actions per second, ` +
			`buys the cheapest upgrade first.`,
		'',
		...table(
			['Time', 'Money', 'Per action', 'Per second', 'Upgrades'],
			report.checkpoints.map((checkpoint) => [
				formatTime(checkpoint.second),
				formatNum(checkpoint.money),
				formatNum(checkpoint.manualIncome),
				formatNum(checkpoint.passiveIncome),
				String(checkpoint.upgradesBought),
			]),
		),
		'',
		...table(
			['Upgrade', 'First bought', 'Final level'],
			report.upgrades.map(({ id, firstBoughtAt, level }) => [
				id,
				firstBoughtAt === null ? 'never' : formatTime(firstBoughtAt),
				String(level),
			]),
		),
		'',
		`Longest wait between purchases: ${formatTime(longestWait.to - longestWait.from)}, ` +
			`starting at ${formatTime(longestWait.from)}.`,
	].join('\n');
}

function table(header: string[], rows: string[][]): string[] {
	const widths = header.map((title, column) =>
		Math.max(title.length, ...rows.map((row) => row[column]?.length ?? 0)),
	);
	const line = (cells: string[]) =>
		`| ${cells.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join(' | ')} |`;
	return [line(header), line(widths.map((width) => '-'.repeat(width))), ...rows.map(line)];
}

function formatNum(value: Num): string {
	return value.lt(1e6) ? value.toFixed(2) : value.toExponential(2);
}

function formatTime(seconds: number): string {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const rest = Math.floor(seconds % 60);
	const parts = [hours && `${hours}h`, minutes && `${minutes}m`, rest && `${rest}s`];
	return parts.filter(Boolean).join(' ') || '0s';
}
