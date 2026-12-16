---
name: video-setup
description: First-time setup and health check for making videos in this repo. Use before the first video on a machine, or when RenderWeld, the ElevenLabs key or the RenderWeld licence seems missing. Checks without spending anything and walks the user through one missing piece at a time.
---

# Video setup

Goal: RenderWeld running and reachable, a RenderWeld API key for you, an
ElevenLabs key, and a RenderWeld licence. Check what's there before asking
the user to do anything, and fix one thing at a time.

## What the user needs

| Piece | Why | Where |
| --- | --- | --- |
| Docker | runs RenderWeld | docker.com |
| RenderWeld server | renders the video | Docker image `renderweld/renderweld` |
| RenderWeld API key (`rf_...`) | lets you call it | made on the server, below |
| RenderWeld licence key | renders and previews refuse without one | renderweld.com/pricing |
| ElevenLabs API key | voice, music, sound effects | elevenlabs.io, Developers, API keys |
| Node 22 or later | runs `scripts/` | nodejs.org |

Licences: the free Personal licence is for noncommercial use only. Ads or
any business use need a Commercial licence key. ElevenLabs music and voice
for commercial use need a paid ElevenLabs plan. Say this plainly when the
video is for an ad.

## Keys: where they live

- Copy `.env.example` to `.env` (gitignored) and let the user fill it in
  themselves, or have them export the variables in their shell.
- You may check that a variable is set (`test -n "$ELEVENLABS_API_KEY"`),
  never print it, echo it, log it or write it anywhere else.
- If a key shows up in the chat, tell the user to revoke it and make a new
  one. Don't use it.

## 1. Check what's there (free)

```sh
node --version                                   # 22 or later
set -a; [ -f .env ] && . ./.env; set +a           # load .env if present
test -n "$RENDERWELD_URL" && echo url-set
test -n "$RENDERWELD_API_KEY" && echo rf-key-set
test -n "$ELEVENLABS_API_KEY" && echo el-key-set
curl -s "$RENDERWELD_URL/readyz"                  # 200 when the server can take work
curl -s -H "Authorization: Bearer $RENDERWELD_API_KEY" "$RENDERWELD_URL/v1/licence"
```

If RenderWeld is connected over MCP instead, `get_capabilities` and
`get_licence` tell you the same.

## 2. Start RenderWeld (if not running)

The user runs these in a folder of their choice (not this repo):

```sh
docker run --rm docker.io/renderweld/renderweld:latest renderweld init | tar -x
cp .env.example .env        # then set RENDERWELD_SECRET_KEY in that file
docker compose up -d
docker compose exec renderweld renderweld keys create --name owner --scopes owner
docker compose exec renderweld renderweld keys create --name agent --scopes read,write,render
```

The server listens on `http://127.0.0.1:4321`. The owner key is for the user.
The agent key goes into this repo's `.env` as `RENDERWELD_API_KEY`. Adding
the `approve` scope lets you approve render plans; leave it out if the user
wants to approve every render themselves.

Installing Docker or running these commands changes the user's machine, so
ask before you run any of them for the user.

## 3. Connect RenderWeld to the agent (optional, nicer)

MCP gives you RenderWeld's tools directly. REST with curl works too.

- Claude Code: `claude mcp add --transport http renderweld http://127.0.0.1:4321/mcp --header "Authorization: Bearer $RENDERWELD_API_KEY"`
- Codex: in `~/.codex/config.toml`, `[mcp_servers.renderweld]` with `url = "http://127.0.0.1:4321/mcp"` and `bearer_token_env_var = "RENDERWELD_API_KEY"`
- Cursor: `.cursor/mcp.json` with the same URL and header

Once connected, read RenderWeld's own guide: resource
`renderweld://guide/workflow`, and its skills with `get_skill` (for example
`captions-and-accessibility`, `sound-and-mix`, `review-and-qa`).

## 4. Licence

The user buys or gets the key at renderweld.com/pricing and activates it
with the owner key: `renderweld licence activate KEY` on the server,
`activate_licence`, or `POST /v1/licence`. That is their step: it accepts
RenderWeld's terms. Don't do it for them.

## 5. ElevenLabs

The user makes an API key in their ElevenLabs account and puts it in `.env`.
To let RenderWeld make the voice itself (`generate_voice`), the server needs
the key too: `RENDERWELD_ELEVENLABS_API_KEY` in RenderWeld's own `.env`, or
`configure_provider`. Music and sound effects are called from here directly,
so this repo's `.env` needs it either way.

## Teams: many people, one setup

One RenderWeld server can serve a team. The owner makes one `rf_` key per
person (`renderweld keys create --name alice --scopes read,write,render`),
with limits if wanted, and puts one licence on the server. Each person keeps
their own key in their own `.env`. The ElevenLabs key can sit only on the
RenderWeld server for voice; music and sound effects still need a key where
the agent runs. Never share one key by committing it.
