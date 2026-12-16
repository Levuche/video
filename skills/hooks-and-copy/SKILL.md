---
name: hooks-and-copy
description: Writes the opening hook (first 1 to 2 seconds) and the ad and post copy for each platform from the research, and saves them to work/<slug>/copy.md. Use after research and before the script.
---

# Hooks and copy

Most viewers decide in the first second or two whether to keep watching. The
hook is the first line spoken and the first words on screen, together.

## Hooks

Write 3 to 5 hooks, each a different kind, each under about 10 words:

- **Call out the viewer:** "Remote workers: your meetings are too long."
- **Surprising fact** (from research, with its source): "Most meetings
  could end 5 minutes early."
- **Problem in their words:** "Another call that should've been an email?"
- **Promise:** "Three habits that cut your meetings in half."
- **Contrast or mistake:** "Stop starting meetings with the background."
- **Question:** only if the answer isn't an easy "no".

Rules:

- Say the topic in the first sentence. No "hey guys", no logo intro.
- On-screen text and voice say the same thing, or the screen says less.
- No claim you can't source from `research.md`. No fake urgency, no fake
  scarcity, no "doctors hate this".
- Big promises about health, money, jobs or looks break platform ad rules.
  Keep it concrete and true.

Pick one, say why in a sentence, and keep the others in `copy.md` for A/B
tests.

## Copy per platform

Write only what the chosen formats need:

| Where | What | Length |
| --- | --- | --- |
| Meta ads (Reels, Stories, Feed) | primary text | first 125 characters carry it |
| | headline | about 40 characters |
| | description | about 30 characters, optional |
| | call-to-action button | Meta's list, for example Learn more, Sign up, Shop now |
| YouTube | title | under 70 characters |
| | description | first 2 lines matter, links after |
| Shorts, Reels, TikTok posts | caption | one line plus 3 to 5 hashtags |
| LinkedIn | post text | 2 to 3 short lines |

Platforms change these limits; check the platform's help page if exact
lengths matter.

## Save `work/<slug>/copy.md`

```markdown
# Copy: <topic>

## Hooks
1. (chosen) <hook>: <why>
2. <hook>
...

## Meta ads
Primary text: ...
Headline: ...
CTA button: ...

## YouTube
Title: ...
Description: ...
```

## Optional: a marketing skills pack

`coreyhaines31/marketingskills` (MIT licence) has `ad-creative` and
`copywriting` skills. If the user wants them, they can install them with
`npx skills add coreyhaines31/marketingskills --skill ad-creative copywriting`.
That installs code from another repo onto their machine, so it's their call;
this skill works without it.
