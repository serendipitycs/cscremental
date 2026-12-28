import type { CosmeticKind } from '@cscremental/content';
import { loadContent } from '@cscremental/content/node';
import { RANKS } from '@cscremental/sim';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CaseArt } from '../../screens/cases/CaseArt.tsx';
import { Badge } from '../../screens/recruits/Badge.tsx';
import { BADGE_FRAMES } from './badge-frames.tsx';
import { CASE_LOOKS } from './case-looks.tsx';
import { HIT_EFFECTS } from './hit-effects.tsx';
import { RANGE_BACKDROPS } from './range-backdrops.tsx';
import { RIVAL_CRESTS, RivalCrest } from './RivalCrest.tsx';
import { TARGET_LOOKS } from './target-looks.tsx';

const content = loadContent();
const seasons = [...content.seasons.values()];
const draw = (node: ReactNode) => renderToStaticMarkup(createElement(Fragment, null, node));

const ART: Readonly<Record<CosmeticKind, Readonly<Record<string, unknown>>>> = {
	badgeFrame: BADGE_FRAMES,
	rangeBackdrop: RANGE_BACKDROPS,
	targetLook: TARGET_LOOKS,
	hitEffect: HIT_EFFECTS,
};

describe('Tour art', () => {
	it.each(Object.keys(ART) as CosmeticKind[])('draws every %s and no others', (kind) => {
		const ids = [...content.cosmetics.values()].filter((cosmetic) => cosmetic.kind === kind);
		expect(Object.keys(ART[kind]).sort()).toEqual(ids.map(({ id }) => id).sort());
	});

	it('draws the case and the rival of every season', () => {
		expect(Object.keys(CASE_LOOKS).sort()).toEqual(seasons.map(({ caseId }) => caseId).sort());
		expect(Object.keys(RIVAL_CRESTS).sort()).toEqual(seasons.map(({ id }) => id).sort());
	});

	it('has no id attributes, which would repeat when a drawing is shown twice', () => {
		const drawings = [
			...Object.values(BADGE_FRAMES),
			...Object.values(RANGE_BACKDROPS),
			...Object.values(RIVAL_CRESTS),
			...Object.values(TARGET_LOOKS).flatMap(({ body, plate }) => [body, plate]),
			...Object.values(HIT_EFFECTS).flatMap(({ body, head }) => [body, head]),
			...Object.values(CASE_LOOKS).flatMap(({ lid, front }) => [lid, front]),
		];
		for (const drawing of drawings) expect(draw(drawing)).not.toMatch(/\sid=/);
	});

	it('falls back to the normal look for an unknown id', () => {
		const badge = (frame: string | null) =>
			draw(createElement(Badge, { aliasId: 'a', seat: 'entry', rank: RANKS[1]!, frame }));
		const caseArt = (caseId: string) => draw(createElement(CaseArt, { caseId }));
		expect(badge('constructor')).toBe(badge(null));
		expect(badge('long-noon-frame-rope')).not.toBe(badge(null));
		expect(caseArt('constructor')).toBe(caseArt('warmup-case'));
		expect(draw(createElement(RivalCrest, { seasonId: 'constructor' }))).toBe('');
	});
});
