# App layout and shared parts

`Shell.tsx` draws the cash bar, the navigation and the page heading. Screens live in
`src/screens/<name>/` and register themselves, so no shared file needs an edit.

## Add a screen

Create `src/screens/<name>/screen.ts`:

```ts
import type { ScreenDefinition } from '../../ui/screens.ts';
import { CupsScreen } from './CupsScreen.tsx';

export default {
	place: 'team',
	title: 'Cups',
	order: 2,
	Component: CupsScreen,
} satisfies ScreenDefinition;
```

- **`place`** is `range`, `team`, `cases`, `loadout`, `tree` or `tour`. A place stays out of the
  navigation until it has a screen. Several screens in one place become tabs, sorted by `order`.
- **`isOpen`** hides a screen until the player has unlocked it.
- **`onEvent`** gets every event, also while the screen is closed. Use it to remember what happened
  until the player comes back.
- **`onNewGame`** runs when an import, a restored backup or a fresh start replaces the game. Forget
  there what `onEvent` remembered.
- **`fill`** stretches a screen to the space between the bars, for the range.
- The component gets `ScreenProps`: the session's snapshot, the content, `dispatch` and
  `subscribeToEvents`.
- **`dispatch`** returns the command's result. **`subscribeToEvents`** also delivers what happens by
  itself, such as a cup won. Call it in an effect and return what it returns, so it stops with the
  screen.
- `#team` opens a place and `#team/cups` one screen in it, so a plain link can point there.

## Look and shared parts

Run `npm run dev` and open `#style` to see every part. `/?places=all` shows all six places, built or
not. Both exist only in development.

- **Colors** are variables in `styles.css`. Lime (`--accent`) marks what the player can do. The five
  rarity colors are only for rarity: put `rarity-<name>` on an element and use `var(--rarity)`.
- **Amounts** go through `useFormat()`, which applies the notation the player chose. Use `whole` for
  things that only come whole, such as Renown. Give them the `number` or `amount` class, so digits
  keep their width.
- **Parts:** `ItemTile`, `StarRating`, `PriceButton`, `Meter`, `Choice`, `Icon` and `InfoTip`, plus
  the classes `panel`, `columns`, `row`, `muted`, `label` and `tag`.
- **Touch:** controls are at least 2.75rem high, and nothing needs hover.
- **Settings** live in `settings.ts`, outside the save.

`fonts/saira.woff2` is Saira's Latin set from `@fontsource-variable/saira`, limited to widths 75 to
100 and weights 400 to 700. Its license is beside it.
