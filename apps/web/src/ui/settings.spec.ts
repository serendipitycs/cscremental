import { describe, expect, it } from 'vitest';
import { parseSettings, SettingsStore } from './settings.ts';

const defaults = { notation: 'standard', textSize: 'normal', motion: 'system' };

function memoryStore() {
	const values = new Map<string, string>();
	return {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => void values.set(key, value),
	};
}

describe('parseSettings', () => {
	it.each([null, '', 'not json', 'null', '[]', '"text"', '{"notation":"toString","motion":1}'])(
		'falls back to the defaults for %s',
		(text) => {
			expect(parseSettings(text)).toEqual(defaults);
		},
	);

	it('keeps the settings it knows and drops the rest', () => {
		expect(parseSettings('{"notation":"letters","textSize":"huge","old":true}')).toEqual({
			...defaults,
			notation: 'letters',
		});
	});
});

describe('SettingsStore', () => {
	it('remembers changes and tells listeners', () => {
		const store = memoryStore();
		const settings = new SettingsStore(() => store);
		let calls = 0;
		settings.subscribe(() => calls++);
		settings.change({ textSize: 'large' });
		expect(calls).toBe(1);
		expect(new SettingsStore(() => store).get()).toEqual({ ...defaults, textSize: 'large' });
	});

	it('still works when the browser blocks storage', () => {
		const settings = new SettingsStore(() => {
			throw new Error('Blocked');
		});
		settings.change({ motion: 'reduced' });
		expect(settings.get()).toEqual({ ...defaults, motion: 'reduced' });
	});
});
