# Appa

A web chat tutor and team workspace for middle-school KidWind teams. Built for the [Hardy Hawks](https://github.com/karl-kahn) 2026 Worlds run; extracted here so other teams (and curious tinkerers) can read, adapt, and run it.

Appa gives each kid their own chat with a turbine-design tutor persona, plus tabs for the team's task board, design journal, test results, blade CAD, fundraising, trip logistics, and quiz prep. The chat is powered by [Claude](https://claude.ai/) via the [Claude Code CLI](https://docs.claude.com/claude-code/) — the server spawns `claude -p` as a subprocess for each session.

## What you need

- **Node.js** 20+
- **Claude Code CLI** installed and on `$PATH` (`claude --version` should work)
- **Anthropic API key** with credits — get one at <https://console.anthropic.com/>

## Quick start

```bash
git clone https://github.com/karl-kahn/kidwind-appa.git
cd kidwind-appa
npm install
cp .env.example .env
# edit .env — at minimum set ANTHROPIC_API_KEY
npm start
```

Then open <http://127.0.0.1:3848>. Pick "Demo Student" or "Demo Coach" from the stub `team.json`, start a chat.

## Wiring it to your team's data

Appa reads team and project data from a "project directory" — the place where `team.json`, `tasks.json`, `transcripts/`, design-journal photos, etc. live. By default that's this repo's own root (the stubs shipped here). To point it at your own project tree, set `APPA_PROJECT_DIR`:

```bash
APPA_PROJECT_DIR=/path/to/my-team-project npm start
```

The files Appa expects (most are optional — Appa creates them as you use the corresponding tabs):

| File / dir | Purpose | Required? |
|---|---|---|
| `team.json` | Roster of students + coaches | **yes** (stub provided) |
| `tasks.json` | Kanban board for team tasks | created on first task |
| `transcripts/` | Per-session JSONL chat logs | created on first chat |
| `test-results.json` | Wind-tunnel test runs | created on first test |
| `design-journal.json` | Dated design notes | created on first entry |
| `designs.json` | Blade design records | created on first design |
| `gears.json`, `quiz-questions.json`, `blooket.json`, `gofundme.json`, `donors.json` | Tab-specific data | created as used |
| `design-journal/photos/`, `gfm-photos/`, `presentation-photos/` | Photo uploads | created on first upload |

See `tutor-prompt.md` and `shared-memory.md` for the tutor persona — these are the Hardy Hawks versions; you'll want to edit them for your own team (or send them to Claude and ask for a generalized version).

## Architecture in 60 seconds

- `index.js` — Express server. Routes for chat (SSE-streaming), board, journal, photos, etc.
- For each chat, spawns `claude -p` with `--setting-sources project` and `--disallowed-tools` denying Bash/Write/Edit/Read/Glob/Grep/MCP/Agent — defense-in-depth on top of `.claude/settings.json`.
- Sessions are in-memory (server restart clears them, but transcripts persist to `transcripts/`).
- `tutor-prompt.md` is injected as the first user message of each session; `shared-memory.md` is appended to the system prompt so knowledge accumulates across sessions.
- `generators.js` — JSCAD-based STL/SVG blade and hub generators driven from chat.
- `prompts.js` — transcript parsing + prompt templates for the tutor + summarization.
- `summarize.js` — one-shot script that summarizes a transcript into `ai-interaction-log.md` via `claude -p`.

## Deployment

The Hardy Hawks setup runs Appa as a user systemd service bound to `127.0.0.1:3848` and exposes it externally via [Tailscale Funnel](https://tailscale.com/kb/1223/funnel). See your hosting provider's docs for an equivalent.

## Security notes

- The frontend is **not authenticated** beyond picking a user from `team.json`. Don't expose it to the open internet without your own auth layer. Tailscale Funnel gives device-level auth via the Tailnet for the Hardy Hawks deployment.
- `index.js` sends a strict CSP header by default.
- Sanitized request body limit is 50kb; multer caps file uploads. Adjust at the top of `index.js` if your reverse proxy can handle more.
- The Claude subprocess runs with `--disallowed-tools` for everything it doesn't need. Tool permissions are layered in `.claude/settings.json` too.

## License

MIT. See [LICENSE](./LICENSE).

## Acknowledgements

Built for the Hardy Hawks during the Hardy Middle School 2025–26 KidWind season. Tested in production by sixth graders, who broke it in many delightful ways.
