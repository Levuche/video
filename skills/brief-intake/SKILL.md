---
name: brief-intake
description: Turns a topic into a video brief by asking the user one question at a time, then shows the plan and waits for a yes before any research (Gate 1). Use at the start of every new video.
---

# Brief intake

The user gives a topic. You need a brief good enough to research and write
from. Ask only what you can't infer, one question per message, each with a
default they can accept in a word.

## Questions, in this order

1. **Goal.** "What should a viewer do after watching: buy, sign up, follow,
   learn?" Default from the topic.
2. **Audience.** "Who is it for?" One sentence.
3. **Platforms.** "Where will it run?" Offer the common sets:
   - Reels and Shorts (9:16)
   - Meta ads: Reels 9:16 plus Feed 4:5
   - YouTube (16:9)
   - all of the above
   Map answers with `formats/presets.json` (`aliases` handles words like
   "reels", "shorts", "vertical", "horizontal"). One video can render in up
   to all of these; they share the script.
4. **Length.** Default from the preset's `seconds.recommended`. Warn if the
   length is over a preset's `seconds.max`.
5. **Voice and music.** "A calm, friendly voice and light music without
   vocals?" Ask the language if it isn't obvious. "No voice" is allowed:
   captions then come from on-screen text.
6. **Call to action and brand.** CTA words, URL, brand colours. Default: the
   house orange (`templates/reel-style`).
7. **Ad or business use?** This decides licences: a RenderWeld Commercial
   key and a paid ElevenLabs plan for commercial use.

Stop asking when the remaining answers have good defaults. Don't ask what
the topic already says.

## Save

Write `work/<slug>/brief.json`:

```json
{
  "topic": "...",
  "goal": "...",
  "audience": "...",
  "language": "en",
  "formats": ["meta-reels", "meta-feed"],
  "targetSeconds": 25,
  "voice": "calm, friendly",
  "music": "light lo-fi, no vocals",
  "cta": "...",
  "brand": { "accent": "#ff7a1a" },
  "commercial": true
}
```

`<slug>`: lowercase letters, digits and dashes, at most 51 characters.

## Gate 1

Show the plan as a short list: topic, goal, audience, each format with its
size (for example "Meta Reels 1080x1920, Meta Feed 1080x1350"), length,
voice, music, CTA, and whether it's commercial. Ask: "Should I start the
research?" Research only after a clear yes. If they change something, update
`brief.json` and show the plan again.
