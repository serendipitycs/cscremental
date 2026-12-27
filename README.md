# CSCREMENTAL

Simple incremental browser game themed around CS2, with original names and art. The core loop
isn't built yet, so the app is a test bench with placeholder content.

## Run it

You need Node 22.17 or newer. Install once:

```bash
npm install
```

Then start the game with hot reload at <http://localhost:5173>:

```bash
npm run dev
```

To try the production build instead, at <http://localhost:4173>:

```bash
npm run preview
```

Each address keeps its own save. Use Export and Import in the game to move one across. Only one tab
can play at a time.

To try the game on a phone in the same network, run `npm run dev -- --host` and open the network
address it prints.

## Commands

| Command                    | What it does                                           |
| -------------------------- | ------------------------------------------------------ |
| `npm run dev`              | Starts the app with hot reload                         |
| `npm run check`            | Runs everything CI runs on a pull request              |
| `npm test`                 | Runs the unit tests                                    |
| `npm run lint`             | Runs ESLint, including the package boundary rules      |
| `npm run format`           | Formats every file                                     |
| `npm run typecheck`        | Type checks every package                              |
| `npm run test:balance`     | Checks the game's pacing against its targets           |
| `npm run test:browser`     | Plays the production build in Chromium                 |
| `npm run test:long`        | Checks pacing over a week of play. CI runs it daily    |
| `npm run content:validate` | Checks every content file and the links between them   |
| `npm run balance`          | Plays the game without a UI and prints the progression |
| `npm run build`            | Builds the site into `apps/web/dist`                   |
| `npm run preview`          | Builds the site, then serves it locally                |

The browser test downloads its own Chromium the first time. On a bare Linux machine, run
`npx playwright install-deps chromium` once if the browser doesn't start.

`npm run balance` takes options after `--`, such as
`npm run balance -- --minutes 120 --actions-per-second 4 --seed other`.

## Layout

| Path               | Contents                                                       |
| ------------------ | -------------------------------------------------------------- |
| `apps/web`         | React app: screens, real-time clock, autosave                  |
| `packages/sim`     | Game rules as pure functions: ticks, commands, seeded rolls    |
| `packages/content` | Everything the game contains, as JSON, plus validation         |
| `packages/format`  | Turns amounts into text for players, with a swappable notation |
| `packages/save`    | Versioned saves, migrations, export and import, storage        |
| `tools/balance`    | Balance simulation command                                     |

Contributors and agents: read [AGENTS.md](AGENTS.md) first.
