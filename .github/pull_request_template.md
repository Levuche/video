## What changes

**Before:**

**After:**

Closes #

## How to check it

<!-- Steps a reviewer can follow: which skill or step changed, and how an agent behaves differently. -->

## Checklist

- [ ] `npm run check` passes
- [ ] If a skill changed: its `description` still says when to use it, and AGENTS.md still names it
- [ ] Every gate (plan, cost, delivery) still asks the user before research, paid calls and publishing
- [ ] No keys, `.env` files, videos or audio in the commits
- [ ] `.env.example` and `skills/video-setup` updated if setup changed
- [ ] Example rebuilt (`npm run build:example`) if scripts or the reel style changed
