import { describe, expect, it } from 'vitest';
import { parseSettings, SettingsStore } from './settings.ts';

const defaults = { notation: 'standard', textSize: 'normal', motion: 'system', volume: 0.2 };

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
		expect(parseSettings('{"volume":0.8}')).toEqual({ ...defaults, volume: 0.8 });
		expect(parseSettings('{"volume":2}')).toEqual({ ...defaults, volume: 1 });
		expect(parseSettings('{"volume":"loud"}')).toEqual(defaults);
	});
});

describe('SettingsStore', () => {
	it('keeps a saved volume that was the default once', () => {
		const store = memoryStore();
		// Any change stores the volume too, so nobody can tell whether the player chose this one.
		store.setItem('cscremental/settings', '{"textSize":"large","volume":0.25}');
		expect(new SettingsStore(() => store).get().volume).toBe(0.25);
	});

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
