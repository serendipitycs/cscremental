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

const storedSchema = z.object({
	version: z.int().positive(),
	data: z.unknown(),
});

export type StoredSection = z.infer<typeof storedSchema>;

export function currentVersion(section: Pick<Section<unknown>, 'migrations'>): number {
	return section.migrations.length + 1;
}

/** The version that stored data was written with, or null when it has no valid header. */
export function storedVersion(input: unknown): number | null {
	return storedSchema.safeParse(input).data?.version ?? null;
}

export function encodeSection<T>(section: Section<T>, value: T): StoredSection {
	return { version: currentVersion(section), data: section.encode(value) };
}

export function decodeSection<T>(section: Section<T>, input: unknown): T {
	const stored = storedSchema.safeParse(input);
	if (!stored.success) {
		throw new SaveError('corrupt', `The ${section.name} save has no valid header.`);
	}

	const { version } = stored.data;
	const latest = currentVersion(section);
	if (version > latest) {
		throw new SaveError(
			'too-new',
			`The ${section.name} save is version ${version}, but this game only reads up to ${latest}.`,
		);
	}

	let { data } = stored.data;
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
	return result.data;
}
