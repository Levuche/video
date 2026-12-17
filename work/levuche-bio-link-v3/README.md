# Levuche "link in bio" ad: render inputs

Working files to re-render this ad without making new audio. No rendered videos here.

- `../levuche-bio-link/voice.mp3`, `music.mp3`: ElevenLabs voice (Matilda) and music, 25.3 s and 27 s.
- `../levuche-bio-link/words.json`: word timings. `storyboard.json`, `brief.json`, `copy.md`, `research.md`.
- `../levuche-bio-link/manifests/tall.json`, `feed.json`: v1 manifests (scene timings); `make.mjs` reads them.
- `make.mjs`: builds one HyperFrames + GSAP scene manifest per format.
- `stills.cjs`: Playwright stills preview (seek the timeline, screenshot).

## Rebuild

1. `npm pack gsap@3.15.1 @fontsource/sora` and unpack (GSAP standard licence; Sora OFL).
2. Upload voice.mp3 and music.mp3 to RenderWeld; put the new asset ids into
   `manifests/tall.json` and `feed.json` (audio uris `asset://...`).
3. Build:
   node make.mjs ../levuche-bio-link/manifests/tall.json ../levuche-bio-link/words.json <gsap.min.js> <sora/files dir> tall-big.json
   node make.mjs ../levuche-bio-link/manifests/feed.json ../levuche-bio-link/words.json <gsap.min.js> <sora/files dir> feed-big.json --feed
   Captions: add --caps=small or --caps=off for the other tall versions.
4. Create a project from each manifest, plan_render, render_project (hyperframes engine), download to output/levuche-bio-link-v3/.
