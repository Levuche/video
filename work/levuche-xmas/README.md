# Levuche Christmas ads: generator and working notes

Three ~24 s ads, each in Meta Reels (1080×1920) and Meta Feed (1080×1350), built as one HyperFrames composition driven by a GSAP timeline. No videos, audio, keys or licences are kept here.

- `make.mjs`: builds one RenderWeld manifest per ad and format. Ads: `rush` (shops, Christmas rush), `love` (a page for someone you love), `gifts` (last-minute digital gifts).
- `brief.json`, `research.md` (sourced facts, read 2026-12-17), `copy.md` (hooks and Meta ad copy), `scripts.md` (voice lines and scene plan).

## Rebuild

1. `npm pack gsap@3.15.1 @fontsource/sora @fontsource/inter` and unpack each into a scratch folder.
2. Stills only (estimated timings, no audio):
   `node make.mjs rush tall out.json --gsap <gsap/dist/gsap.min.js> --sora <sora/files> --inter <inter/files>`
3. Final: add `--words <words.json> --voice asset://... --music asset://...`. Words come from the ElevenLabs with-timestamps response via `scripts/alignment-to-words.mjs`. The voice is ElevenLabs premade "Jessica" (`cgSgspJ2msm6clMCkdW9`), Eleven Multilingual v2. The music is one 28 s Eleven Music instrumental shared by all three ads.
   Headline font: Sora 800 is the default. For Fraunces 800 instead, `npm pack @fontsource/fraunces@5.3.2`, unpack it and add `--head fraunces --head-dir <fraunces/files>`. This swaps the headline face (h1 letter-spacing −0.03em) and leaves Inter as it is. Scenes grow by about 4.5 KB, to 228–241 KB.
4. Create a project, then `validate_project`, `plan_render` and `render_project` with the planId. RenderWeld limits a scene's html + css to 256 KB; these come to about 224–236 KB.

## Notes

- Ad 3 shows buying: Levuche checkout doesn't take buyers in the EU or UK yet, so run Ad 3 outside them.
- Every product claim was checked on levuche.com on 2026-12-17 (see `research.md`). Gift cards, menus, built-in bookings, private pages, shipping, forms and "minutes" are not claimed.
- Ad 2's audio was re-levelled after rendering (ffmpeg loudnorm to −14 LUFS, then a limiter for peaks under −2 dB) because the render peaked at −0.6 dB.
