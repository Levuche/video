---
name: reel-style
description: The house look for every video made here (soft orange glows, scrolling dot grid, word-pill captions, pop and slide motion, 0.2 s fades, 30 fps) and how to change colours or add a new scene type within RenderWeld's no-script rule. Use when writing scenes or changing how videos look.
---

# Reel style

The look lives in `templates/reel-style/base.css`. `scripts/build-manifest.mjs`
puts it into every html scene, so storyboards only pick a scene type.

## What it looks like

- Dark background (`#0b0b0f`), white text, orange accent `#ff7a1a` and a
  lighter `#ffb04a`.
- Two soft orange glows drifting slowly on smooth back-and-forth curves, and
  a faint dot grid scrolling upward. They keep moving across scene cuts.
- Headlines in heavy weight (900), with `*accent*` words in orange.
- Motion: slide up and fade in (ease-out cubic), pop with a small overshoot
  (back easing), letter-by-letter typing with a blinking caret.
- 0.2 s fade in at the start and out at the end; 0.2 s crossfades between
  scenes.
- Captions: word pills, two or three words at a time, the spoken word in an
  orange box, popping in. They come from the voice's word timings.
- 30 fps.

## Rules from RenderWeld

- **No JavaScript.** RenderWeld blocks scripts in html scenes and moves time
  by seeking CSS animations. Everything that moves is CSS `@keyframes` with
  `animation-delay` in seconds from the scene's start.
- **No external files.** No web fonts, images or CSS from URLs. Upload
  images as assets and use `asset:<id>` in the html.
- **Sizes in units.** Use `var(--u)` (1% of the shorter side) for sizes, so
  every format scales. RenderWeld sets `--rf-safe-*` to the safe area; keep
  text inside `.stage`.
- **Tall frames.** In 9:16, the bottom 35% sits under the platform's buttons
  and ad text. The build keeps content above 46% from the bottom when
  captions are on, and puts the caption band at 47% to 62% of the height.

## Change colours

In `storyboard.json`: `"style": { "accent": "#00b2ff", "accent2": "#7fd8ff",
"background": "#0b0b0f", "text": "#ffffff", "mutedText": "#b9b9c8",
"fontFamily": "Inter, Noto Sans, DejaVu Sans, sans-serif" }`. Only fonts the
RenderWeld server has installed render; upload others as font assets.

## Add a scene type

1. Add the markup in `sceneBody()` in `scripts/build-manifest.mjs`, using the
   classes in `base.css` (`.stage`, `.headline`, `.sub`, `.kicker`, `.show`,
   `.pop`, `.type`, `.list`, `.stat`, `.button`).
2. Delays are `style="--d:0.4"` (seconds after the scene starts).
3. Add new CSS to `base.css`, CSS only.
4. Build the sample and run `check-manifest.mjs`.
5. Add it to the table in `skills/script-storyboard`.

For one-off scenes, use `type: "raw"` with any RenderWeld scene, including
RenderWeld's built-in templates (`list_templates`).
