# Sounds of the range

`../sound.ts` decides what plays when. `synth.ts` makes every sound from its recipe in
`recipes.ts` when the game starts, and `player.ts` plays them. There are no audio files, so players download only the recipes.

**Source and licence:** every sound is original, made by the code in this folder. Nothing is
recorded, sampled or taken from another game. Anyone who adds an audio file must use one with a CC0
licence and list its source, author and licence here.

## Rules

- A shot starts at once. Don't add a compressor node, because it delays everything by a few
  milliseconds.
- A new shot fades out the last one, and a limiter without delay catches the rest, so overlapping
  shots never clip.
- `sounds.spec.ts` checks the recipes for length, loudness and overlap.
