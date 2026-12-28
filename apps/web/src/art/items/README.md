# Item art

Original drawings for all items, and a shape for each rarity. Those of a season are in `../tours`. Nothing here needs an edit to use
it on a screen.

| Part                             | Use it for                                                               |
| -------------------------------- | ------------------------------------------------------------------------ |
| `<ItemIcon itemId={item.id} />`  | The picture alone, such as the `art` of `ItemTile`                       |
| `<ItemPlate item={item} />`      | A square with picture, color and shape, for loadout slots and case reels |
| `<RarityMark rarity={rarity} />` | The shape alone, beside the rarity's name in odds and summaries          |

- **Size:** set `--item-size` on the part or anything around it. The default is 5.5rem, and pictures
  stay clear down to 2.5rem.
- **Color** comes from `rarity-<name>` in `styles.css`. `ItemPlate` and `RarityMark` set it
  themselves. `ItemIcon` takes it from around it, which `ItemTile` provides.
- **Never show a rarity by color alone.** Use its shape, its written name, or both. The shapes are one
  chevron, two chevrons, a diamond, four diamonds and a crown, from blue to gold.
- **Screen readers** get the name and rarity from `ItemPlate`. Pass `decorative` when both are
  written beside it. `ItemIcon` and `RarityMark` are always silent.

## Add a drawing

Add it under the item's ID in the file for its slot, or in one for its season in `../tours`, on a 64 by
64 grid. Use the `art-` classes from
`items.css` instead of fixed colors, and no `id` attributes. An item without a drawing shows a box.
