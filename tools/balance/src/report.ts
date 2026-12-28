import { formatNum } from '@cscremental/format';
import type { GameEvent } from '@cscremental/sim';
import type { PlayOptions, PlayReport } from './play.ts';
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

/** Formats one player's first run as Markdown. */
export function formatPlay(report: PlayReport, player: string, options: PlayOptions): string {
	const { longestWait, notBuilt } = report;
	const at = (minute: number | null) => (minute === null ? 'never' : formatTime(minute * 60));
	return [
		`## First run of the ${player} player`,
		'',
		`Seed \`${options.seed}\`, up to ${options.minutes} minutes.`,
		'',
		`- First ascension: ${at(report.ascendedAt)}`,
		`- Subbing out unlocked: ${at(report.teamCompletedAt)}`,
		`- Longest wait between purchases: ${at(longestWait.to - longestWait.from)}, ` +
			`starting at ${at(longestWait.from)}`,
		...(notBuilt.length > 0 ? [`- Commands without rules so far: ${notBuilt.join(', ')}`] : []),
		'',
		...table(
			['Time', 'Money', 'Team per second', 'From aiming', 'Focus', 'Training', 'Cups'],
			report.samples
				.filter(({ minute }) => minute % 10 === 0)
				.map((sample) => [
					at(sample.minute),
					formatNum(sample.money),
					formatNum(sample.teamIncome),
					sample.aimingShare === null ? '-' : formatShare(sample.aimingShare),
					formatShare(sample.focus),
					sample.trainingLevels.join(' / '),
					String(sample.cupsWon),
				]),
		),
		'',
		...table(
			['Time', 'What happened', 'Cups'],
			report.moments.map(({ minute, event, cupsWon }) => [
				at(minute),
				describeEvent(event),
				String(cupsWon),
			]),
		),
	].join('\n');
}

function describeEvent(event: GameEvent): string {
	const details = [];
	if ('seat' in event) details.push(event.seat);
	if ('rank' in event) details.push(event.rank);
	if ('cupId' in event && event.cupId !== null) details.push(event.cupId);
	return [event.type, ...details].join(' ');
}

const formatShare = (share: number) => `${Math.round(share * 100)}%`;

function table(header: string[], rows: string[][]): string[] {
	const widths = header.map((title, column) =>
		Math.max(title.length, ...rows.map((row) => row[column]?.length ?? 0)),
	);
	const line = (cells: string[]) =>
		`| ${cells.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join(' | ')} |`;
	return [line(header), line(widths.map((width) => '-'.repeat(width))), ...rows.map(line)];
}

function formatTime(seconds: number): string {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const rest = Math.floor(seconds % 60);
	const parts = [hours && `${hours}h`, minutes && `${minutes}m`, rest && `${rest}s`];
	return parts.filter(Boolean).join(' ') || '0s';
}
