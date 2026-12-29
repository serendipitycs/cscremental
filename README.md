# CSCREMENTAL

Simple incremental browser game themed around CS2, with original names and art. The first run can be
played from the first shot to the first ascension, which takes about 80 minutes.

## Run it

You need Node 22.17 or newer. Install once:

```bash
npm install
```

Then start the game with hot reload at <http://localhost:5173>:

```bash
npm run dev
```

That version has test controls above the game, which production builds leave out:

- **Speed** plays up to 100 times as fast.
- **Skip** plays a minute, ten minutes or an hour at once.
- **Auto-aim** shoots for you. Until the team is full, most income and the cups need someone who
  shoots, so turn it on before you skip. It doesn't buy or sign anything.

To try the production build instead, at <http://localhost:4173>:

```bash
npm run preview
```

Each address keeps its own save. Use Export and Import in the game to move one across. Only one tab
can play at a time.

To try the game on a phone in the same network, run `npm run dev -- --host` and open the network
address it prints.

## Commands

| Command                    | What it does                                          |
| -------------------------- | ----------------------------------------------------- |
| `npm run dev`              | Starts the app with hot reload                        |
| `npm run check`            | Runs everything CI runs on a pull request             |
| `npm test`                 | Runs the unit tests                                   |
| `npm run lint`             | Runs ESLint, including the package boundary rules     |
| `npm run format`           | Formats every file                                    |
| `npm run typecheck`        | Type checks every package                             |
| `npm run test:balance`     | Checks the game's pacing against its targets          |
| `npm run test:browser`     | Plays the production build in Chromium                |
| `npm run test:long`        | Checks pacing with many seeds. CI runs it daily       |
| `npm run content:validate` | Checks every content file and the links between them  |
| `npm run balance`          | Plays a first run without a UI and prints how it went |
| `npm run build`            | Builds the site into `apps/web/dist`                  |
| `npm run preview`          | Builds the site, then serves it locally               |

The browser test downloads its own Chromium the first time. On a bare Linux machine, run
`npx playwright install-deps chromium` once if the browser doesn't start.

`npm run balance` plays as a `typical` player. After `--` it takes other options, such as
`npm run balance -- --player idle --minutes 120 --seed other`:

- `--player` is `beginner`, `typical`, `expert` or `idle`, who stops aiming once the team is full.
- `--stops-aiming 15` makes any of them stop aiming at that minute.

To see how the game goes on over 100 ascensions, play a study. It takes every core for an hour or
more. The first command plays everything, and the second only what it names:

```sh
node --experimental-strip-types tools/balance/src/study-cli.ts --file /tmp/study.jsonl
node --experimental-strip-types tools/balance/src/study-cli.ts --file /tmp/idle.jsonl --scenarios idle --seeds 4
```

`tools/balance/src/study.ts` lists the scenarios. A study that was stopped continues with the same
command. Use a new file after changing rules or content.

## Layout

| Path               | Contents                                                       |
| ------------------ | -------------------------------------------------------------- |
| `apps/web`         | React app: screens, real-time clock, autosave                  |
| `packages/sim`     | Game rules as pure functions: ticks, commands, seeded rolls    |
| `packages/content` | Everything the game contains, as JSON, plus validation         |
| `packages/format`  | Turns amounts into text for players, with a swappable notation |
| `packages/save`    | Versioned saves, migrations, export and import, storage        |
| `tools/balance`    | Simulated players, pacing targets and the balance commands     |

Contributors and agents: read [AGENTS.md](AGENTS.md) first.
