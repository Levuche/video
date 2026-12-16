# Sample: "Three habits that make remote meetings shorter"

A worked example, built offline with no paid calls and no RenderWeld server.

- `brief.json`: the answers to the intake questions.
- `storyboard.json`: six scenes, four formats (Reels, Shorts, Feed, YouTube).
  The `asset://ast-000...` ids and the voice id are placeholders; a real run
  puts the ids RenderWeld returns there.
- `sample-alignment.json`: made-up word timings in ElevenLabs' format, so the
  scripts can be tested without spending credits. Not real speech.
- `words.json`: `alignment-to-words.mjs` output for it.
- `manifests/`: what `build-manifest.mjs` makes: one RenderWeld project for
  9:16 (rendered once, used for Reels and Shorts), one for 4:5, one for 16:9.

Rebuild after changing the scripts or the style:

```sh
npm run build:example
node scripts/check-manifest.mjs examples/sample-topic/manifests
```

The manifests also pass RenderWeld's own manifest schema. Rendering them
needs a RenderWeld server, a licence and real audio assets.
