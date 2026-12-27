import { z } from 'zod';
import { SaveError } from './errors.ts';

/** Turns data of one version into data of the next. Never edit a migration that has shipped. */
export type Migration = (data: unknown) => unknown;

/** One independently versioned part of the save. */
export interface Section<T> {
	readonly name: string;
	/** `migrations[0]` upgrades version 1 to 2, so the current version is always length + 1. */
	readonly migrations: readonly Migration[];
	/** The stored form of the current version. */
	readonly schema: z.ZodType<T>;
	encode(value: T): unknown;
}

export interface DecodedSection<T> {
	readonly value: T;
	readonly savedAt: number;
}

const envelopeSchema = z.object({
	version: z.int().positive(),
	/** Unix time in milliseconds. */
	savedAt: z.number().nonnegative(),
	data: z.unknown(),
});

export function currentVersion(section: Pick<Section<unknown>, 'migrations'>): number {
	return section.migrations.length + 1;
}

export function serializeSection<T>(section: Section<T>, value: T, savedAt: number): string {
	return JSON.stringify({
		version: currentVersion(section),
		savedAt,
		data: section.encode(value),
	});
}

export function deserializeSection<T>(section: Section<T>, text: string): DecodedSection<T> {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		throw new SaveError('corrupt', `The ${section.name} save is not valid JSON.`);
	}

	const envelope = envelopeSchema.safeParse(parsed);
	if (!envelope.success) {
		throw new SaveError('corrupt', `The ${section.name} save has no valid header.`);
	}

	const { version, savedAt } = envelope.data;
	const latest = currentVersion(section);
	if (version > latest) {
		throw new SaveError(
			'too-new',
			`The ${section.name} save is version ${version}, but this game only reads up to ${latest}.`,
		);
	}

	let data = envelope.data.data;
	try {
		for (const migrate of section.migrations.slice(version - 1)) data = migrate(data);
	} catch (error) {
		throw new SaveError(
			'corrupt',
			`The ${section.name} save could not be migrated: ${String(error)}`,
		);
	}

	const result = section.schema.safeParse(data);
	if (!result.success) {
		throw new SaveError(
			'corrupt',
			`The ${section.name} save is damaged: ${z.prettifyError(result.error)}`,
		);
	}
	return { value: result.data, savedAt };
}
