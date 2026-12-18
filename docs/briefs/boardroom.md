# Boardroom

Status: design picked (mockup 15, `artifacts/boardroom-15-lock-and-control.html`). Nothing is built until the owner says yes.

## What it is

The first page of Second Brain. One screen that shows every project, chat and bot at once, on a 24-inch monitor that is always on.

- Top: the clock and this week's rings (chat turns, landed, answered, bot runs). On the left, the chats and bots working now. On the right, everything waiting on the owner, oldest first.
- Bottom: one verdict and its reason for every project, as Control Center tiles. Also the bot runs left this week and the work landed per day.
- 24-inch mode: no sidebar, full screen, cursor hidden when idle, a small pixel shift every few minutes.
- On a phone it stacks into one column.

## Where everything comes from

Every source is read on the owner's PC, by plain code, every few minutes. Nothing here adds a model call.

| On the screen | Source | How it is read |
|---|---|---|
| Projects | Sub-folders of the projects folder (`D:\claude`) | Folder list, as `/projects` does today |
| Commits, last commit, "no git", "no remote", uncommitted changes | Each project folder | Read-only git: `log`, `status --porcelain`, `remote`. Never writes. |
| Chats, chat turns, "gone quiet" | Claude Code session files under `~/.claude/projects` (terminal and desktop app) | `chats.js`, extended to count turns per project per week |
| Where a chat stands, what it asked | The chat summaries the app already makes (small model, only for quiet chats) | No new calls |
| Working now | A session file written in the last 3 minutes. Bot jobs with status "running". | File times, `jobs.json` |
| "No output N min" | A working session whose file has not grown for N minutes while its last line is a tool call | File size over time |
| Bots and runs left | `jobs.json`, the daily cap | As today |
| Waiting on you | Chats waiting on the owner, bot reports with a "NEEDS YOU" line, the planner's bot offers, open questions in the record | Merged and sorted oldest first |
| Landed | Commits this week plus chats finished this week | Git and chat states |

Not connected, and shown as such on the Sources page: Claude app chats (claude.ai), Claude Code cloud sessions, ChatGPT and the Grok app. They do not live on the PC. Claude app and ChatGPT can come in later from their data exports.

## Verdicts

These are plain rules, checked top to bottom, and the first match wins. The screen always shows the reason in words.

1. **Parked:** the owner parked it. It is hidden from the review.
2. **At risk:** no git, no remote, or uncommitted changes older than 3 days.
3. **Burning:** 30 or more chat turns and bot runs this week, and nothing landed.
4. **Stuck:** a chat was cut off or a bot run failed, and nothing has happened since.
5. **Waiting on me:** something for this project is waiting on the owner.
6. **Doing well:** something landed this week.
7. **Not enough to judge:** the folder is under 7 days old, or has fewer than 5 turns in total.
8. **Unstaffed:** no chat and no bot ever.
9. **Idle:** nothing for 7 days or more.

Focus puts a star on a project and gives it first pick of bot runs. It is not a verdict.

## Actions

Every action is a new event in the log, and Undo is one more event. Nothing touches a project folder.

- **Focus:** star the project, so the planner picks it first.
- **Bot runs a day:** change this project's share of the daily cap.
- **Park / Unpark:** hide or show it. The folder is not touched.
- **Not yet:** snooze for tonight, tomorrow, next week or a date.
- **Open:** copies `claude --resume <id>` and opens the project folder. If a chat cannot be opened safely, it says so and names the chat.
- **Answer from here:** the mockup's answer buttons copy the answer, ready to paste into the chat. A later step could continue the chat without the owner (`claude -p --resume`), on its own branch with file tools only. That step needs the owner's yes first.

## Grok

- **Grok Bot, xAI's always-on agent:** no public API, and no webhook that carries a task, as far as can be found. It cannot be driven by the app. Forwarding stays as it is: `/grok topic`, forward the request, forward the answer back, and it files itself.
- **Grok Build, xAI's coding CLI (`grok`):** has a documented headless mode with JSON output, and signs in with the xAI account. That is the same pattern as `claude -p`. If headless use runs on the owner's Grok subscription, the app can run Grok jobs the same way it runs Claude jobs: research briefs and lighter digests to Grok, code and hard reasoning to Claude. This is not verified. The owner checks on the PC first.
- If Grok Build keeps session files on disk like Claude Code does, its chats can show in "Working now" and "Waiting on you" too.
- Running Grok changes the rule in `CLAUDE.md` that says "Grok: not called by this app". That rule changes only with the owner's yes.

## Build order

Each step is tested against a throwaway `--dir`, with stand-in session files, stand-in git folders and a fake `claude`. The owner then checks it on the PC.

1. **Read side:** git facts per project, turns per project per week, the verdict rules, and one `/api/board` answer that holds the whole screen.
2. **The page:** mockup 15 in `app/public/index.html` as the first panel, with loading, empty, stale and lost contact states, and 24-inch mode.
3. **Actions:** Focus, runs a day, Park, Not yet and Open as log events, with Undo.
4. **Phone:** `/board` on Telegram (the top of the screen as text), and verdicts in the daily brief.
5. **Grok runner:** only after the owner confirms Grok Build works signed in. `app/grok.js` mirrors `app/claude.js`, with a `SECONDBRAIN_GROK_CMD` stand-in for tests.

### Where it stands

- Steps 1 to 4 are built. The page is its own screen at `/board` (`app/public/board.html`), linked from the
  dump box, rather than a panel inside it, so it can sit full screen on the monitor. The daily brief gets
  a short Boardroom part with only Burning, Stuck and At risk.
- Step 5 waits on two answers from the owner: whether `grok` signs in with the xAI account or an API key,
  and which `grok` options turn off its shell and file tools, so a run can only read and search.

## Rules that keep holding

- The Boardroom only reads the project folders. It never writes in them.
- Plain code. No new model calls beyond the chat summaries the app already makes.
- No real project names, tokens or record data in the repo or in tests.
- Work on a branch. Nothing goes to main without the owner's yes.
- Everything in `CLAUDE.md` still holds: no dependencies, no build step, localhost only, append-only log, bots on their own branch with file tools.
