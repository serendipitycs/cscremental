# Working in this repository

Run `npm run check` before you push. It runs the same checks as a pull request. The commands
are listed in [README.md](README.md).

## Package boundaries

```text
content  <-  sim  <-  save    <-  web
                 <-  format  <-  web, balance
```

A package may only import from packages to its left, and by name rather than by path. ESLint and the
type checker enforce this.

- **`packages/content`** owns the content types. The types come from the schemas in `schema.ts`.
- **`packages/sim`** holds every game rule. It has no UI, DOM, Node, clock or `Math.random`, and it
  imports only types from `content`. Content is passed in as an argument.
- **`packages/save`** turns game state into stored text and back. It knows nothing about rules.
- **`packages/format`** turns amounts, gains and wait times into text for people. A setting
  stores a key of `notations`, and `formatNum`, `formatWhole` and `formatMultiplier` take
  `notations[key]`. Use `formatWhole` for what only comes whole, such as Renown. Never format an
  amount anywhere else, and never save formatted text.
- **`apps/web`** shows state and sends commands. It never calculates a price, income or drop itself.

Packages export TypeScript source, and Node runs it directly. There is no build step between
packages, so imports need the `.ts` extension, and enums and parameter properties don't work.

## Style

- Prettier and `.editorconfig` set the format: tabs, single quotes and semicolons. Run
  `npm run format`.
- Tests are `*.spec.ts` files beside the module they test.
- Comments explain why, not what.
- Pass the current time into functions. Only `main.tsx` and `clock.ts` in `apps/web` read the real
  clock, and ESLint enforces it.
- Add a dependency to the `package.json` of the package that uses it. npm also lets a package import
  what another one installed, so a missing entry won't fail on its own.

## Simulation rules

- State is immutable. `advance` and `applyCommand` return a new state.
- The same state, content and commands must give the same result. Use `rollWeighted` or
  `nextUint32` for chance, and store the generator state they return.
- Rolls match in every browser. Amounts can differ in the last digits, because JavaScript engines
  may round `Math.pow` differently, so never compare amounts exactly between machines.
- Use `Num` for any amount that can grow without limit. Create it with `num()`. Only `num.ts`
  imports the big-number library. Never call `toNumber()` in a rule, because it turns values above
  1e308 into infinity. `modifiedNumber` does it for stats that stay small.
- Time is counted in ticks, `TICKS_PER_SECOND` per second. The app turns real time into ticks.

## Building a feature in parallel

Each feature has a folder in `packages/sim/src`, such as `range` or `cups`. `<feature>/index.ts` holds
its commands, its events, its rules and the functions that others read. Everything it exports is
public, also for screens. A comment that starts with "Missing" says what isn't built yet.

- **Stay in your folder.** Fill in the missing parts and add files, commands, events and exports
  there. Nothing outside needs to change, because `Command`, `GameEvent` and `index.ts` pick them up.
  Keep the exported functions that exist, since others already call them.
- **Command handlers** return the new state, or a `Refusal` such as `'too-expensive'`.
- **`onTick`** runs once per tick, after income is paid. `engine.ts` sets the order of the features.
- **`onEvent`** is how features affect each other. Winning a cup emits `cupWon`, and cases, recruits
  and circuits each react to it. Never change another feature's part of the state directly.
- **`rules.apply`** runs any command from inside a rule. The Coach uses it.
- **Don't use an imported value while a file loads**, except from files such as `num.ts`,
  `rules.ts`, `time.ts` and `numbers.ts`. Features import each other, so use the others only inside
  functions.
- **Numbers** that no content file holds go in `<feature>/numbers.ts`.
- **`keepLatest`** in `latest.ts` keeps a result until something it reads changes. When such a function
  reads another part of the state, add that part to its list. `latest.spec.ts` finds missing ones.
- **Modifiers** from aim upgrades, traits, items and the tree all count in `modifiedAmount` and
  `modifiedNumber`. Give them the starting value.
- **Income comes in two kinds**, and `income.ts` puts both together. Cups raise only team income.
  Items, traits and the tree raise that and the range's pay per hit.
- **`GameState.session`** is never saved. It holds the aim range, the time since the last command, and
  whether an automatic ascension waits for the Tour cup.

For tests, `content.fixture.ts` has content of every kind and `samples.fixture.ts` has states from
the first minute to ascension 100. Screens import them from `@cscremental/sim/samples`. With
`npm run dev`, `/?sample=fullTeam` opens the app in one of those states, without touching the save.
States with a season are in `@cscremental/sim/tour-samples`, such as `/?sample=tourItemChoice`.
Screens get the result and events of a command from `dispatch` in their `ScreenProps`, and every
event, also those that happen by themselves, from `subscribeToEvents`.

## Adding content in parallel

Each entry is its own file, and there is no index file to edit. Agents that add different entries
never touch the same file. Only the recruits' aliases share one.

| Kind              | Contents                                                                     |
| ----------------- | ---------------------------------------------------------------------------- |
| `aim-upgrades`    | Upgrades for the aim range                                                   |
| `seats`           | The five places in the team, with prices and income                          |
| `cups`            | The cups of the first run                                                    |
| `recruits/traits` | Traits. The aliases are in `recruits/aliases.json`                           |
| `targets`         | `standard`, `plate`, `pair` and `runner`, each with its own fields           |
| `items`, `cases`  | Items, and the cases that drop them                                          |
| `tree`            | Nodes of the ascension tree                                                  |
| `contracts`       | Daily and weekly contracts                                                   |
| `cosmetics`       | What a season gives to change how the game looks                             |
| `seasons`         | Six-week seasons: first day, case, cup and rival, weekly contracts and track |

1. Create `packages/content/data/<kind>/<id>.json`. The `id` in the file must match the file name.
   Copy a neighboring file for the fields, or read `packages/content/src/schema.ts`.
2. Run `npm run content:validate`, then `npm run balance` if the entry affects progression.

Amounts and modifier values are strings, such as `"1.5e400"`, because JSON numbers stop at about
1e308. Items have a `rarity` of `blue`, `purple`, `pink`, `red` or `gold`, a `slot` and an optional
`seasonId`. Never delete the file of a season that has run, because items and saves keep its id.

Items, cosmetics, and the case and rival of a season also need a drawing in `apps/web/src/art`. The
README files there say where, and a test fails while one is missing.

To avoid conflicts:

- **Add entries in one pull request and change a schema in another.** A schema change touches every
  file of that kind, so it lands first and alone.
- **Take different ids.** Start the id with your theme, such as `harbor-`, when others add the same
  kind.
- **Edit a case's drop list in one pull request at a time.** It is the one file that several new
  items may need.
- **Never rename or delete an id that has been released.** Saves refer to it. Change the `name`
  instead.
- If `package-lock.json` conflicts, take the version from `main` and run `npm install`.

Use original names, descriptions and art. Never use Valve's assets, skin names or case names.

## Adding balance and browser tests

- **Balance targets** are all in `tools/balance/src/targets.ts`. Test them against the real rules and
  content in a `*.balance.spec.ts` file in the same folder. These run on every pull request, so keep
  the whole set to about a minute.
- **Judge pace by the average of several runs**, because luck alone can put a single run outside its
  limits after any change to the rolls. The daily check uses `describeMisses`, which also limits how
  many runs may be unusual.
- **Long simulations**, such as 100 ascensions, go in a `*.long.spec.ts` file there. They run once a
  day on `main`, not on pull requests.
- **Later runs** are played by `playLongGame` in `long-game.ts`. Luck with drops can double the time to a
  circuit, so compare players with many seeds. The pacing study in [README.md](README.md)
  does that, and the daily tests play a smaller one with `playStudy`.
- **Browser tests** are `*.spec.ts` files in `apps/web/e2e`. Import `test` from `./test.ts`, which
  stops the page's clock and fails on page errors. Move time with `page.clock.runFor`, never with a
  real wait. Write expected amounts with `formatNum`. There are no retries, so fix a test that fails
  sometimes instead of running it again.
- **Browser tests of sample states** set `baseURL` to `SAMPLES_URL` from `./samples.ts`, because only the
  development version opens them. Use it for screens that the game's own content can't reach yet.

## Changing what is saved

Run state is cleared by a new run, and permanent state is kept. Each is a section with its own
version in `packages/save/src/sections`. Both are stored as one text, so a save is written completely
or not at all.

A save is checked before it is written, so state that can't be loaded again never replaces a good
save. Only one tab plays at a time, which `playing-tab.ts` in `apps/web` arranges. As a second line
of defense, `SaveStorage` refuses to overwrite a save that it didn't read or write itself, such as
one from a newer version of the game.

To change the stored shape of a section:

1. Append a migration to that section's `migrations`. This raises the version. Don't edit a
   migration that has been released.
2. Update the section's `schema` and `encode`.
3. Add a `packages/save/fixtures/<section>-v<version>.json` for the new version, and update
   `expected` in `fixtures.spec.ts`. Leave the older fixtures alone, because they stand for real
   players' saves.

Only one open pull request at a time may add a migration to a section, because two would claim the
same version.

## Changes that need Sylvie's approval

The review agent merges once CI and review pass, except for these, which need her yes first:

- the save format: `packages/save`, or anything that changes `RunState`, `PermanentState` or the
  random generator in `packages/sim/src/rng.ts`
- CI and deployment: `.github`, and the scripts in the root `package.json`
- major balance changes, including any change to a target in `tools/balance/src/targets.ts`
