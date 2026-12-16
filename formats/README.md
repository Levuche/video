# Formats

`presets.json` is the one place for platform sizes. Each preset has:

- `width`, `height`, `fps`: the render size (30 fps for the reel style).
- `group`: `tall` (9:16), `feed` (4:5 and 1:1) or `wide` (16:9). Formats in a
  group share one RenderWeld project; each size in it becomes a variant.
- `safe`: pixels at each edge where the platform covers the picture, with the
  source. Keep text and logos inside.
- `seconds`: a recommended range and the platform's maximum.
- `rwPlatform`: the platform name RenderWeld uses for its own safe area.
- `file`, `sources`: the upload spec and where it came from.

`aliases` maps everyday words ("reels", "shorts", "vertical") to presets.

Platforms change these. When you update a number, update its source and the
`checked` date at the top, and run `npm run check`.
