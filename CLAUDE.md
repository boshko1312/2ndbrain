# Second Brain

A local, private "dump box" for one person. They send text, screenshots, files and voice notes from a
Telegram bot or a local web page; the app saves each one to a dated record on their own disk, sorts it,
and keeps their projects moving with unattended Claude Code runs.

## Layout

- `app/server.js`: dependency-free Node server (Node 18+), bound to 127.0.0.1:4317. Owns the record, the
  HTTP API and the wiring between the modules below.
- `app/sort.js`: rule-based sorter (kind, area, project, tags). Learns from entries the person sorted or
  corrected themselves. Returns `sure`; Claude is only asked when it is not, or when there is an image.
- `app/claude.js`: runs `claude -p` (Claude Code, non-interactive) so everything uses the subscription
  signed in on the computer. Never an API key: `ANTHROPIC_API_KEY` is stripped from the child's environment.
- `app/promises.js`: promises, the one kind of commitment (for a person, a role, "work" or "me"); ideas and
  "keep an eye on" items too. Read from each entry by rules at once, or by the existing sorting call when Claude
  is on and the words suggest one (no extra call). Kept, missed and moved follow the owner's rulings at the top
  of the file. Every change is a `promise` event; a bad day is a `badday` event.
- `app/drop.js`: the drop folder `<record>/drop`. Each file is read once into an entry, then moved to
  `drop/added/<day>/`; nothing is deleted. New Downloads can be copied in too (off by default, copy only).
- `app/grok.js`: runs the Grok Build program (`grok`) headless, only when switched on. `/grok` research: web search
  and page reading only. `/image` and `/video`: Grok's image and video tools only (the only case that uses
  `bypassPermissions`, safe because nothing else is present); the files Grok keeps under `~/.grok/sessions/` are copied
  into the record as an entry and sent to the phone, never into a project folder. A picture sent with `/image` or
  `/video` as its caption, or replied to, is put in Grok's working folder as `start.*` and Grok edits or animates it
  (then it may also read files). `/style Project: words` keeps a look per project (`settings.json`), added to every
  picture and video for it. `/grok x topic` asks the research to look at posts on x.com. `/grokdo`: a project bot run by
  Grok (see bots). AI programs get the same through the connector: `grok_image`, `grok_video` (both with an optional
  `start_file`, which must be a picture in the projects folder or the record's `files/`) and `grok_research` (`on_x`);
  the connector's opening note tells Claude Code when to use them. Every run also passes a blocked list of command, edit and helper tools, because Grok ignores the whole
  allowed list when one name in it is unknown. Connections (MCP) and Claude's skills
  are switched off in every run: Grok loads Claude Code's by default, this app's connector included, and then asks itself
  for the picture until its steps run out. Never commands; `XAI_API_KEY` is stripped. Daily caps for research,
  pictures and videos. It uses the person's SuperGrok weekly allowance; the cost Grok reports is list price, not a charge.
- `app/gemini.js`: Gemini through Google's Antigravity program (`agy`), only when switched on (`/gemini on`). Makes the
  `/image` pictures, does `/research` (and `/grok topic`), and runs `/geminido` project bots; Grok does these when Gemini is
  off, and always reads X (`/grok x`) while it is on. `/gemini question` with a video, recording, PDF or picture has it look at that
  file (AI programs: `gemini_look`). It has no video tool: `/video` uses Grok, or hands back a request to paste into Google Flow. Every run passes its
  own settings: `useG1Credits:false` (never spends credits), `agentMode:""` (its Auto mode writes outside the project folder,
  tested) and permission rules: commands, web pages, connections, the record and the temp folder denied, writing allowed
  only in the project folder. API keys are stripped. Started without a shell. Pictures come from `~/.gemini/antigravity-cli/brain/<run>/`.
  Google's rules on running it from other programs are unclear; the owner knows and chose to use it.
- `app/vault.js` + `app/mcp.js`: the record for the person's AI programs. `mcp.js` is a small MCP connector (stdio,
  no dependencies) that Claude Code, Grok, Codex or Gemini start themselves; it passes each request to the running
  app on localhost with that AI's own key (`SECONDBRAIN_KEY`). Every AI may search, read and add notes (marked as
  theirs); only the one master may edit, mark done and delete. Each change is listed on the Settings page with Undo,
  and a delete waits in `<record>/bin/` for 7 days first. Keys are made on the Settings page and only their
  fingerprints are kept, in `<record>/ai.json`.
- `app/telegram.js`: the phone bot, by long polling. One paired chat only.
- `app/bots.js`: jobs, the runner, the daily planner, the daily brief, most Telegram commands.
- `app/voice.js` + `app/transcribe.py`: speech to text with the `faster-whisper` Python package on the
  computer (optional; the only Python in the project). Voice notes, audio and video get their words as text.
- `app/chats.js`: reads Claude Code session files under `~/.claude/projects` and reports chats gone quiet.
- `app/board.js` + `app/public/board.html`: the Boardroom at `/board`. Every project, chat and bot on one
  screen, judged by plain rules (no model calls). Reads project folders with read-only git; Focus, Park,
  bot runs a day and "Not yet" are `board` events in the log, each with Undo. `/board` on the phone.
- `app/life.js` + `app/public/day.html`: the person's day at `/day` (`#today`, `#calendar`, `#health`). A plan of
  time blocks drawn from their usual day plus dated events, with buffers; done/partly/skipped per block; "re-plan from
  now" only moves blocks later and lets buffers and free time give way. Dates and birthdays (one-off, weekly, monthly,
  yearly) read from plain words; morning and evening routines; supplements with ticks and a forgiving streak (never dose
  advice); a gym log (sets, reps, weight) with last time, best and next-time numbers. Plain code, no model calls.
  Phone messages on a timer: the morning plan at wake time, the evening shutdown and tomorrow's plan, supplement times,
  an hour before timed dates, and a ping at each block's start once the day's plan is saved.
- `app/public/shell.html`: the side menu and colours every page shares (Today, Capture, Promises, Calendar, Health,
  Boardroom, Field, Chats, Bots, the person's own app links, Settings; a bottom bar on a phone). The server puts it where a page says `<!--shell-->`.
- `app/public/index.html`: the local page, one view per menu item: Capture (dump box and feed, promises beside it on
  a wide screen), Promises, Chats, Bots, Settings (Your apps, AI connections, Sorting, drop folder, Grok, Phone).
  "Your apps" are plain links (name and http(s) address, kept in `settings.json`) that open the person's other apps. The address ends in `#promises` etc.
- `app/field/`: the particle view. Served at `/field` with the real record; `node app/build-demo.js`
  rebuilds the example-data demo in `artifacts/second-brain-os.html`.
- `start.cmd`, `stop.cmd`, `autostart-on.cmd`, `autostart-off.cmd`: Windows launchers.

## Where data lives

The record is a folder next to the repository (`../2ndbrain-record`, or `--dir`), never inside it:
`log/YYYY-MM.jsonl` (append-only events: add, edit, delete, board, promise, badday, and date, day, tick, gym
for the day planner), `files/` (attachments),
`settings.json` (bot token, switches, app links), `life.json` (usual day, routines, supplements, reminder times and
which reminders went out today), `jobs.json`, `chats.json`, `usage.json` (Claude calls and tokens per day), `ai.json` and `bin/` (AI connections),
`drop/` and `drop.json`, `grok/` (Grok's empty working folder). Project folders sit beside the app in the same parent
folder; each sub-folder there counts as a project.

## Rules that must keep holding

- No dependencies and no build step for the app. Plain Node and one HTML file.
- Nothing private goes in the repository. No tokens, no record data, no real project names in tests.
- The server listens on localhost only, checks the Host header, and refuses writes without the `X-2B` header.
- The log is append-only. Edits are new events. Delete removes an entry's lines and files and leaves a
  tombstone.
- A bot gets file tools only (Read, Glob, Grep, Edit, Write; for a Grok bot read_file, grep, list_dir, search_replace,
  write): no shell, no network. In a git folder it
  works on its own `bot/...` branch; the app commits there and returns the folder to the owner's branch.
  Nothing is merged or pushed. A folder with uncommitted changes is left alone. No git means read-only.
- Deleting an entry also removes its promises' lines, because they quote its words.
- AI programs reach the record only through `/api/ai/*` with their own key; notes they add never become promises.
  The app's own `claude -p` calls run with `--strict-mcp-config`, so they never load the connector.
- The drop folder never deletes; Downloads is only ever read and copied from.
- Text shown to the person: plain words, no jargon, and say what was done.

## Who does what

- Rules (`sort.js`): every entry, free, instant.
- Claude via `claude -p`: sorting when the rules are unsure and for images (haiku), reading where a chat
  stands (haiku), the daily planner (sonnet), project bots (Claude Code's default model). Promises ride on
  the sorting call (an extra `items` field) and only when the entry's words suggest one. All of it counts
  against the subscription's usage limits, so keep calls few and small. Calls and tokens are counted per day.
- Grok: off by default. Switched off, `/grok topic` makes a request the person forwards to their own Grok
  bot by hand. Switched on (page or `/grok on`), the app runs `grok` on the computer with their own login,
  up to a daily cap, web tools only. Switched on, `/image Project: what` and `/video Project: what` make one picture or
  short video (saved in the record, sent to the phone), and `/grokdo Project: task` gives a project bot task to Grok
  instead of Claude. All of it uses the person's Grok plan, not the Claude subscription. Either way, an entry starting with `BRIEF · title` and `Project:` /
  `Area:` / `Tags:` lines is filed by that header with no model call.
- Voice: local `faster-whisper`, no model service.
- The daily brief, `/promises`, `/find`, `/status`, `/chats`, `/badday`, reminders: plain code, no model.
- The day planner, calendar, routines, supplements and gym (`/today`, `/tomorrow`, `/replan`, `/date`, `/dates`,
  `/gym`, `/supps`, `/morning`, `/evening`): plain code, no model.

## Working on it

- Run: `node app/server.js --port 4317 --dir <record folder>`.
- There is no test suite in the repo. Test with a throwaway `--dir`, and stand-ins set by environment
  variables: `SECONDBRAIN_CLAUDE_CMD` (a fake `claude`), `SECONDBRAIN_TELEGRAM_API` (a fake Telegram),
  `SECONDBRAIN_CLAUDE_DIR` (session files), `SECONDBRAIN_BASE` (the projects folder), `SECONDBRAIN_GROK_CMD`
  (a fake `grok`), `SECONDBRAIN_GROK_HOME` (where Grok keeps its sessions), `SECONDBRAIN_GEMINI_CMD` and `SECONDBRAIN_GEMINI_HOME` (the same for `agy`), `SECONDBRAIN_DOWNLOADS` (a stand-in Downloads folder).
- Lines in `app/*.js` are long single statements. Never put a `//` comment in the middle of a line.
  Run `node --check` on every file you touch.
- Untested on real Windows, real Telegram and real Claude Code at the time of writing: treat reports
  from the person's machine as the source of truth.
