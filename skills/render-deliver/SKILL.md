---
name: render-deliver
description: Creates the RenderWeld projects from the built manifests, renders every format, reviews frames against the safe areas, downloads the videos to output/<slug>/ and asks before anything is uploaded or published (Gate 3). Use after voice-music-sfx.
---

# Render and deliver

Rendering needs a RenderWeld licence (Commercial for ads) and happens only
after the yes at Gate 2.

```sh
set -a; . ./.env; set +a
W=work/<slug>
cat $W/manifests/index.json     # which project and variant makes which preset
```

## 1. Create or update the projects

One project per manifest in `$W/manifests/` (`tall.json`, `feed.json`,
`wide.json`, whichever exist).

- MCP: `create_project` with the manifest (or `update_project` if the
  `projectId` exists).
- REST:
  ```sh
  curl -sf -H "Authorization: Bearer $RENDERWELD_API_KEY" -H 'content-type: application/json' \
    -d @$W/manifests/tall.json "$RENDERWELD_URL/v1/projects"
  ```

Then `validate_project`. Fix what it says in the storyboard and rebuild; don't
hand-edit the manifests.

## 2. Captions

`get_captions` shows the caption cues built from the voice. Show the user
any cue the quality check flags (too fast to read, too long) and fix it in
the storyboard's voice line or with `update_captions`. Approve captions only
when the user says so.

## 3. Plan and render

1. `plan_render` (per project) shows each output's size, length and an
   estimate.
2. `render_project` with the `planId`. With variants, leave out `variant` to
   render all of them.
3. If it answers 409 `approval_required`, show the user the plan. Only after
   their yes, call `approve_render_plan` (needs the `approve` scope) and
   render again with the `approvalToken`.
4. `get_job` with `waitSeconds: 45`, repeated, until `succeeded` or `failed`.

A 403 `licence_required` means no licence is active: stop and tell the user
(`skills/video-setup`, step 4).

## 4. Review before calling it done

For each render: `get_frames` with `overlay: "safe"` (a contact sheet of the
first frame, every scene and every cut). Check:

- all text inside the safe area, nothing under the 9:16 platform buttons
  (bottom 35%);
- captions readable, not covering the headline;
- picture changes with the voice, not before or after it;
- nothing cut off in any format (4:5 and 16:9 crop differently);
- the CTA is on screen for at least 2 s.

`get_render_output` reports the QA checks (loudness, frozen or black
frames). Fix problems in the storyboard and render again; a re-render reuses
the paid audio. Ask before generating any new paid audio.

## 5. Download

```sh
mkdir -p output/<slug>
curl -sf -H "Authorization: Bearer $RENDERWELD_API_KEY" \
  -o output/<slug>/meta-reels.mp4 "$RENDERWELD_URL/v1/renders/<renderId>/output"
```

Name each file after its preset (one render can serve several presets of the
same size: copy it under each name). Also put `copy.md` and any caption
files there. `output/` is gitignored, so videos never go into git.

## Gate 3

Tell the user what's in `output/<slug>/` and the length of each file. Then
ask before any step that leaves the machine:

- uploading to YouTube, Meta, TikTok or anywhere else;
- publishing a post or starting an ad;
- a GitHub release with the videos (on a public repo, anyone can download
  it);
- sharing a RenderWeld download link (`downloadUrl` works without a key for
  about an hour).

Do only the step they say yes to, and nothing else.
