import {
	BrowserStorage,
	deserializeGame,
	MemoryStorage,
	serializeGame,
	type KeyValueStore,
	type SaveStorage,
} from '@cscremental/save';
import { awayShare, createGameState, num, teamIncome, type GameState } from '@cscremental/sim';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { GameSession } from './session.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOON = new Date(2026, 11, 27, 12).getTime();

/** Without the Coach, who would spend the money that these tests count. */
const saved: GameState = {
	...samples.fullTeam,
	permanent: { ...samples.fullTeam.permanent, coachUnlocked: false },
};
const income = teamIncome(saved, sampleContent);
const awayIncome = income.mul(awayShare(saved, sampleContent));

/** One device: its clock, its storage and the tabs opened on it. */
function createDevice(savedAt = NOON) {
	const values = new Map([['cscremental/save', serializeGame(saved, savedAt)]]);
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	const device = {
		now: NOON,
		open: (storage: SaveStorage = new BrowserStorage(store)) =>
			GameSession.open({
				content: sampleContent,
				storage,
				now: () => device.now,
				createSeed: () => 'seed',
			}),
		/** Closes the running game and opens it again once the clock shows `time`. */
		reopenAt: async (session: GameSession, time: number) => {
			await session.stop();
			device.now = time;
			return device.open();
		},
		/** What `clock.ts` does each time its timer fires. */
		tick: (session: GameSession, milliseconds: number, clockChange = milliseconds) => {
			device.now += clockChange;
			session.passTime(session.takeRealTime(milliseconds));
		},
		stored: () => deserializeGame(values.get('cscremental/save')!),
	};
	return device;
}

const gained = (session: GameSession) => session.getSnapshot().state.run.money.sub(saved.run.money);
/** Everything earned, as minutes at the closed-game rate. */
const awayMinutes = (session: GameSession) => gained(session).div(awayIncome).toNumber() / 60;
/** Everything earned, as minutes at the normal rate. */
const playedMinutes = (session: GameSession) => gained(session).div(income).toNumber() / 60;

describe('a closed game', () => {
	it('pays once when it opens, and says so until the summary is closed', async () => {
		const device = createDevice();
		device.now = NOON + HOUR;
		const session = await device.open();
		expect(awayMinutes(session)).toBeCloseTo(60);
		const { timeAway } = session.getSnapshot();
		expect(timeAway).toMatchObject({ awaySeconds: 3600, paidSeconds: 3600 });
		expect(timeAway!.money.div(gained(session)).toNumber()).toBeCloseTo(1);

		session.dismissTimeAway();
		expect(session.getSnapshot().timeAway).toBeNull();
		const reopened = await device.open();
		expect(awayMinutes(reopened)).toBeCloseTo(60);
		expect(reopened.getSnapshot().timeAway).toBeNull();
	});

	it('is paid without a summary after a short absence', async () => {
		const device = createDevice();
		device.now = NOON + 30 * SECOND;
		const session = await device.open();
		expect(awayMinutes(session)).toBeCloseTo(0.5);
		expect(session.getSnapshot().timeAway).toBeNull();
	});

	it('shows no summary when there is no team to earn anything', async () => {
		const device = createDevice();
		device.now = NOON + HOUR;
		const start = serializeGame(createGameState('seed'), NOON);
		const session = await device.open(new MemoryStorage(start));
		expect(session.getSnapshot()).toMatchObject({
			timeAway: null,
			state: { permanent: { latestDay: '2026-12-27' } },
		});
		expect(session.getSnapshot().state.run.money.eq(num(0))).toBe(true);
	});
});

describe('a changed clock', () => {
	it('pays the same hours once when it moves forward, back and forward again', async () => {
		const device = createDevice();
		let session = await device.reopenAt(await device.open(), NOON + 90 * MINUTE);
		expect(awayMinutes(session)).toBeCloseTo(90);
		session = await device.reopenAt(session, NOON);
		expect(session.getSnapshot().timeAway).toBeNull();
		session = await device.reopenAt(session, NOON + 90 * MINUTE);
		expect(awayMinutes(session)).toBeCloseTo(90);
		session = await device.reopenAt(session, NOON + 100 * MINUTE);
		expect(awayMinutes(session)).toBeCloseTo(100);
	});

	it('pays the same hours once when it moves while the game is open', async () => {
		const device = createDevice();
		const session = await device.open();
		device.tick(session, 100, 90 * MINUTE);
		expect(awayMinutes(session)).toBeCloseTo(90);
		device.tick(session, 0, -90 * MINUTE);
		device.tick(session, 0, 90 * MINUTE);
		expect(awayMinutes(session)).toBeCloseTo(90);
	});

	it('does not pay again for time that was played before it moved back', async () => {
		const device = createDevice();
		let session = await device.open();
		for (let minute = 0; minute < 30; minute++) device.tick(session, MINUTE);
		expect(playedMinutes(session)).toBeCloseTo(30);
		session = await device.reopenAt(session, NOON);
		session = await device.reopenAt(session, NOON + 30 * MINUTE);
		expect(playedMinutes(session)).toBeCloseTo(30);
	});

	it('keeps an open game running at normal speed while it is behind', async () => {
		const device = createDevice();
		const session = await device.open();
		device.tick(session, MINUTE, -3 * HOUR);
		device.tick(session, MINUTE);
		expect(playedMinutes(session)).toBeCloseTo(2);
	});

	describe.each([
		['3 hours', 3 * HOUR],
		['30 seconds', 30 * SECOND],
	])('set back by %s, played for ten minutes and corrected', (_, setBack) => {
		/** Ticks once a minute, like a tab in the background. */
		const playBehind = async () => {
			const device = createDevice();
			const session = await device.open();
			device.tick(session, 0, -setBack);
			for (let minute = 0; minute < 10; minute++) device.tick(session, MINUTE);
			return { device, session };
		};

		it('pays that time once when the game is open', async () => {
			const { device, session } = await playBehind();
			for (let round = 1; round <= 3; round++) {
				device.tick(session, 0, setBack);
				expect(playedMinutes(session)).toBeCloseTo(round * 10);
				expect(session.getSnapshot().timeAway).toBeNull();
				device.tick(session, 0, -setBack);
				for (let minute = 0; minute < 10; minute++) device.tick(session, MINUTE);
			}
		});

		it('pays that time once when the game is closed', async () => {
			const { device, session } = await playBehind();
			const reopened = await device.reopenAt(session, device.now + setBack);
			expect(playedMinutes(reopened)).toBeCloseTo(10);
			expect(reopened.getSnapshot().timeAway).toBeNull();
		});

		it('still pays for time away after the correction', async () => {
			const { device, session } = await playBehind();
			device.tick(session, 0, setBack);
			const reopened = await device.reopenAt(session, device.now + HOUR);
			expect(playedMinutes(reopened)).toBeCloseTo(10 + 30);
		});
	});

	it('pays for a sleep that happened while it was behind, once it is corrected', async () => {
		const device = createDevice();
		const session = await device.open();
		device.tick(session, 0, -3 * HOUR);
		// Only five minutes of the sleep are caught up, because the clock shows no time away.
		device.tick(session, HOUR);
		expect(playedMinutes(session)).toBeCloseTo(5);
		device.tick(session, 0, 3 * HOUR);
		expect(playedMinutes(session)).toBeCloseTo(5 + 55 / 2);
	});

	it('pays again after a while when a clock that was ahead stays corrected', async () => {
		const device = createDevice(NOON + 3 * HOUR);
		let session = await device.open();
		for (let minute = 0; minute < 10; minute++) device.tick(session, MINUTE);
		session = await device.reopenAt(session, device.now + 4 * HOUR);
		expect(playedMinutes(session)).toBeCloseTo(10 + 30);
	});

	it('starts again from now after it was more than a day ahead', async () => {
		const device = createDevice(NOON + 400 * DAY);
		let session = await device.open();
		expect(awayMinutes(session)).toBe(0);
		session = await device.reopenAt(session, NOON + HOUR);
		expect(awayMinutes(session)).toBeCloseTo(60);
	});
});

describe('a tab that slept', () => {
	it.each([
		['keeps counting', 90 * MINUTE],
		['stands still', 100],
	])("is paid once when the browser's timer %s during sleep", async (_, measured) => {
		const device = createDevice();
		const session = await device.open();
		device.tick(session, measured, 90 * MINUTE);
		expect(awayMinutes(session)).toBeCloseTo(90);
		expect(session.getSnapshot().timeAway).toMatchObject({ paidSeconds: 90 * 60 });
		expect(device.stored().savedAt).toBe(device.now);

		device.tick(session, MINUTE);
		expect(playedMinutes(session)).toBeCloseTo(45 + 1);
	});

	it('is paid for the sleep even if it saves before its timer runs', async () => {
		const device = createDevice();
		const session = await device.open();
		device.now += 90 * MINUTE;
		await session.save();
		expect(device.stored().savedAt).toBe(NOON);
		device.tick(session, 100, 0);
		expect(awayMinutes(session)).toBeCloseTo(90);
	});

	it.each([
		['keeps counting', 3 * MINUTE],
		['stands still', 100],
	])('catches up a short sleep in full when the timer %s', async (_, measured) => {
		const device = createDevice();
		const session = await device.open();
		device.tick(session, measured, 3 * MINUTE);
		expect(playedMinutes(session)).toBeCloseTo(3);
		expect(session.getSnapshot().timeAway).toBeNull();
	});

	it('adds a second sleep to a summary that is still open', async () => {
		const device = createDevice();
		const session = await device.open();
		device.tick(session, HOUR);
		device.tick(session, 3 * HOUR);
		expect(session.getSnapshot().timeAway).toMatchObject({
			awaySeconds: 4 * 3600,
			paidSeconds: 3 * 3600,
		});
		expect(awayMinutes(session)).toBeCloseTo(180);
	});

	it('notices a new day while the game is open', async () => {
		const device = createDevice();
		device.now = NOON + 12 * HOUR - MINUTE;
		const session = await device.open();
		expect(session.getSnapshot().state.permanent.latestDay).toBe('2026-12-27');
		device.tick(session, MINUTE);
		expect(session.getSnapshot().state.permanent.latestDay).toBe('2026-12-28');
	});
});

describe('two open tabs', () => {
	it('pay the time up to the handover in one tab and the rest in the other', async () => {
		const device = createDevice();
		const first = await device.open();
		for (let minute = 0; minute < 10; minute++) device.tick(first, MINUTE);
		// Its timer is slowed down in the background, so the last 40 seconds weren't played yet.
		device.now += 40 * SECOND;
		await first.stop();
		const second = await device.open();
		const atHandover = 10 + 40 / 60 / 2;
		expect(playedMinutes(second)).toBeCloseTo(atHandover);

		// The timer of the stopped tab still fires, but must not earn or save anything.
		device.tick(first, MINUTE);
		await first.save();
		device.tick(second, MINUTE, 0);
		await second.save();
		expect(second.getSnapshot().stopped).toBe(false);
		expect(playedMinutes(second)).toBeCloseTo(atHandover + 1);
	});

	it('pay a sleep once when the other tab took over in the meantime', async () => {
		const device = createDevice();
		const asleep = await device.open();
		device.now += 90 * MINUTE;
		const second = await device.open();
		expect(awayMinutes(second)).toBeCloseTo(90);

		device.tick(asleep, 100);
		await expect.poll(() => asleep.getSnapshot().stopped).toBe(true);
		const third = await device.reopenAt(second, device.now);
		expect(awayMinutes(third)).toBeCloseTo(90);
	});
});

describe('replacing the running game', () => {
	it('does not pay an imported save for the time since it was exported', async () => {
		const device = createDevice();
		const session = await device.open();
		const text = session.exportText();
		device.tick(session, HOUR);
		await session.importText(text);
		expect(awayMinutes(session)).toBe(0);
		expect(session.getSnapshot().timeAway).toBeNull();
		device.tick(session, MINUTE);
		expect(playedMinutes(session)).toBeCloseTo(1);
	});

	it('remembers how far an imported save was already paid', async () => {
		const ahead = createDevice(NOON + 3 * HOUR);
		const text = (await ahead.open()).exportText();
		const device = createDevice();
		let session = await device.open();
		await session.importText(text);
		session = await device.reopenAt(session, NOON + 3 * HOUR);
		expect(awayMinutes(session)).toBe(0);
	});
});
