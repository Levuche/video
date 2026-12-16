# video

Turn a topic into a finished video for ads or social media, with any AI
coding agent.

Open this repo in Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot or
another agent that reads `AGENTS.md`, and say:

> Make a video about *your topic*.

The agent follows the steps in [AGENTS.md](AGENTS.md): it asks you a few
questions one at a time, shows you the plan, researches, writes the hook,
script and ad copy, and shows you the script and the cost. Only after your
yes does it make the voice, music and sound effects and render every format
you picked. Finished videos land in `output/<topic>/` on your machine.

There's nothing to run yourself and no background worker: the repo is
written steps plus a few small scripts the agent uses.

## What it makes

One script, several formats in one go:

| Format | Size | For |
| --- | --- | --- |
| `youtube` | 1920x1080, 16:9 | YouTube |
| `youtube-shorts` | 1080x1920, 9:16 | Shorts |
| `meta-reels`, `meta-stories` | 1080x1920, 9:16 | Facebook and Instagram Reels and Stories, Reels ads |
| `meta-feed` | 1080x1350, 4:5 | Facebook and Instagram Feed ads |
| `meta-square` | 1080x1080, 1:1 | square Feed posts |
| `tiktok` | 1080x1920, 9:16 | TikTok |
| `linkedin-feed` | 1080x1350, 4:5 | LinkedIn |
| `x-wide` | 1920x1080, 16:9 | X |

Each has its safe zone (where platform buttons and ad text cover the picture)
and its length limit, in [formats/presets.json](formats/presets.json).

The look: dark background, two soft orange glows drifting slowly, a scrolling
dot grid, bold headlines that pop or slide in, word-by-word captions in pills,
0.2 s fades, 30 fps. See [templates/reel-style](templates/reel-style).

## What you need

- [RenderWeld](https://renderweld.com), running in Docker on your machine or
  a server, with a licence key. The free Personal key is for noncommercial
  use; ads and business use need a Commercial key.
- An [ElevenLabs](https://elevenlabs.io) API key for voice, music and sound
  effects. Commercial use needs a paid plan.
- Node 22 or later.

The agent walks you through setup the first time
([skills/video-setup](skills/video-setup/SKILL.md)). Keys go in `.env`
(copy `.env.example`), which git ignores. Each person uses their own keys;
nothing secret lives in this repo.

**Teams:** one RenderWeld server can serve everyone. The owner creates one
`rf_` key per person and puts one licence on the server.

## When it asks you

The agent always stops and waits for your yes:

1. **Before research:** the plan (topic, audience, formats, length, voice).
2. **Before spending anything:** the script, the formats, and the cost of
   voice, music, sound effects and rendering.
3. **Before anything leaves your machine:** uploading, posting, running an
   ad, or a GitHub release.

## Where the videos go

`output/<topic>/<format>.mp4`, plus the ad copy and caption files. `output/`
and `work/` are in `.gitignore`, so videos never end up in git. To share
them, ask the agent for a GitHub release (public on this repo) or upload them
yourself.

## Layout

```
AGENTS.md                  the procedure every agent follows
CLAUDE.md, GEMINI.md       point Claude Code and Gemini CLI at AGENTS.md
skills/                    one folder per step (Agent Skills format)
.claude/skills, .agents/skills   links to skills/ for agents that look there
formats/presets.json       platform sizes, safe zones, length limits
templates/reel-style/      the house look, CSS only
scripts/
  build-manifest.mjs       storyboard to RenderWeld manifests, one per format group
  check-manifest.mjs       offline checks before any paid step
  alignment-to-words.mjs   ElevenLabs timings to caption words
  check-repo.mjs           what CI runs (npm run check)
examples/sample-topic/     a worked example, built offline
```

## Contributing

Branch from `dev` as `type/short-name` (for example `skill/thumbnail` or
`fix/caption-band`) and open a pull request into `dev`; only `dev` goes into
`main`. CI checks the skills, guides, presets, example and that no key or
video was committed. Run `npm run check` before you push.

## Licence

MIT for this repo. RenderWeld and ElevenLabs have their own terms; what you
render is subject to your licences with them.
