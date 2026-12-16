# Reel style

`base.css` is the house look, inlined into every html scene by
`scripts/build-manifest.mjs`. CSS only: RenderWeld blocks scripts in scenes
and moves time by seeking CSS animations.

- Two soft orange glows drifting on smooth back-and-forth paths
- A faint dot grid scrolling upward
- Headlines that pop in word by word (back easing), slide up and fade in
  (ease-out cubic), or type letter by letter with a caret
- 0.2 s fades at the start and end, 0.2 s crossfades between scenes
- Word-pill captions from the voice's word timings (set in the manifest)
- 30 fps

How to change colours or add a scene type: `skills/reel-style/SKILL.md`.
