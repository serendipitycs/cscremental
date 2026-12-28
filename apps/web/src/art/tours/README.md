# Tour art

Original drawings for the seasons, by the ID of the content they belong to. A look that has no
drawing shows as the normal one.

| File                  | Holds                                                       | Drawn by                |
| --------------------- | ----------------------------------------------------------- | ----------------------- |
| `long-noon-items.tsx` | Items of the season, part of `ITEM_ART`                     | `ItemIcon`, `ItemPlate` |
| `case-looks.tsx`      | Lid and front of a Tour case                                | `CaseArt`               |
| `RivalCrest.tsx`      | The rival of the Tour cup. Set its size with `--crest-size` | `RivalCrest`            |
| `badge-frames.tsx`    | `badgeFrame` cosmetics                                      | `Badge`                 |
| `range-backdrops.tsx` | `rangeBackdrop` cosmetics                                   | `Backdrop`              |
| `target-looks.tsx`    | `targetLook` cosmetics                                      | `TargetDrawing`         |
| `hit-effects.tsx`     | `hitEffect` cosmetics                                       | `Impacts`               |

Players mix cosmetics freely, so check a new one beside those of the other kinds:

- **Backdrops** stay darker than every target, also in small bright places such as a moon or a lamp.
- **Targets** only change the inside of the body. The outline, the head, the marks that count hits, and
  the colors of pairs and runners all tell the player something. Keep the body about as bright as the
  normal one, on average. A paler body hides the head from color-blind players, and a darker one
  disappears into the backdrop.
- **Hit effects** are larger for a head hit, and must also look right standing still, because players
  can turn motion off. They are faint then. Give every part `hit-burst` or `hit-fall`, so that it
  doesn't hide the next target.
- **Badge frames** leave the bars for the rank free.
- Nothing has an `id` attribute, because a page can show the same drawing twice.
