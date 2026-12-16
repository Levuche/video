---
name: script-storyboard
description: Writes the voice-over and the scene list into work/<slug>/storyboard.json, builds the RenderWeld manifests offline with scripts/build-manifest.mjs and checks them, then shows the script, formats and cost for Gate 2. Use after hooks-and-copy.
---

# Script and storyboard

One storyboard makes every format. `scripts/build-manifest.mjs` turns it
into one RenderWeld manifest per format group (tall 9:16, feed 4:5 and 1:1,
wide 16:9), because captions sit in a different place in each.

## Write the script

- About 2.5 spoken words per second. A 25-second video is about 60 words.
- Scene 1 is the hook from `copy.md`. Last voiced scene leads into the CTA.
- One idea per scene, 2 to 5 seconds each. Short sentences.
- Write numbers the way they're said ("twenty five") in the voice line, and
  as digits on screen. Every fact traces to `research.md`.
- On-screen text is shorter than the voice: 2 to 6 words.

## storyboard.json

```json
{
  "slug": "shorter-meetings",
  "title": "Three habits that make remote meetings shorter",
  "goal": "...",
  "audience": "...",
  "language": "en",
  "fps": 30,
  "formats": ["meta-reels", "youtube-shorts", "meta-feed", "youtube"],
  "style": { "accent": "#ff7a1a", "accent2": "#ffb04a" },
  "captions": { "mode": "burned" },
  "scenes": [
    { "id": "hook", "type": "hook", "kicker": "Work tip", "text": "Your meetings are *too long*", "voice": "Your meetings are too long, and it is not your fault." },
    { "id": "cta", "type": "cta", "text": "One *work tip* a week", "button": "Follow", "seconds": 2.5 }
  ],
  "audio": {
    "voice": { "uri": "asset://ast-...", "voiceId": "..." },
    "music": { "uri": "asset://ast-...", "volume": 0.5 },
    "sfx": [{ "scene": "hook", "at": 0.05, "uri": "asset://ast-...", "volume": 0.7 }]
  }
}
```

`examples/sample-topic/storyboard.json` is a complete one.

### Scene types

`*word*` marks a word in the accent colour.

| type | fields | looks like |
| --- | --- | --- |
| `hook` | `text`, `kicker`?, `sub`? | big headline, words pop in one by one |
| `statement` | `text`, `kicker`?, `sub`? | headline slides up and fades in |
| `typed` | `text`, `kicker`?, `sub`?, `cps`? | headline typed letter by letter with a caret |
| `list` | `title`, `items[]`, `kicker`? | title, then glowing dots and lines one by one |
| `stat` | `value`, `label`, `sub`?, `kicker`? | huge number pops, label under it |
| `cta` | `text`, `button`, `url`?, `kicker`? | headline, glowing pill button, URL |
| `raw` | `scene` (a RenderWeld scene object) | anything else, for example a template scene or an image |

Every scene also takes `id` (lowercase, dashes), `voice` (the words spoken
during it) and `seconds` (used before voice timings exist, and for end cards
after the last voiced scene). `notes` is kept for reviewers.

`formats` names presets from `formats/presets.json` (or their aliases).

### Timing

- Before the voice exists, each scene lasts its `seconds`.
- With `--words words.json`, each voiced scene starts just before its first
  word and runs until the next scene starts; the last voiced scene ends 0.6 s
  after the last word (`endPadSeconds`). The `voice` lines must be exactly the
  text sent to ElevenLabs, split across scenes, or the cuts drift (the script
  warns). Scenes without `voice` may only come after the last voiced one.

## Build and check (free, offline)

```sh
node scripts/build-manifest.mjs work/<slug>/storyboard.json
node scripts/check-manifest.mjs work/<slug>/manifests
```

Before audio exists, leave `audio` out of the storyboard. Fix every error.
`manifests/index.json` says which project and variant makes which preset.

## Gate 2

Show the user, briefly:

1. The script, scene by scene: voice line, then on-screen text.
2. The formats and renders: for example "1080x1920 once, used for Reels and
   Shorts; 1080x1350 for Feed; 1920x1080 for YouTube: 3 renders".
3. The paid steps with an estimate (see `voice-music-sfx`): voice
   characters, music seconds, number of sound effects, and that rendering
   needs their RenderWeld licence (Commercial for ads).
4. Licences that apply.

Ask: "Should I generate the voice, music and sound effects and render?"
Wait for yes. Any change to the script means showing it and asking again.
