# 2ndbrain — particle field

A second-brain visualisation where every glowing particle is one knowledge
unit. Units gather into topic clusters that behave like small galaxies; linked
topics are joined by streaming filaments; unfiled fragments drift in a sparse
outer halo.

![Body shape with the scan running](screenshots/os-28-body-scan.png)

## Use it: the local app

`app/` is the working Second Brain. It runs on your own computer, needs only Node.js 18 or newer, and sends nothing anywhere.

```
node app/server.js --open        (on Windows: double-click start.cmd)
```

- **Dump**: one box at `http://localhost:4317`. Type anything, paste a screenshot with Ctrl+V, or drop files, then Ctrl+Enter. No fields to fill in.
- **Sorted for you**: `app/sort.js` decides what each entry is (note, idea, thought, to-do, question, decision), its area of life, its project and its tags. It uses rules and word lists, and learns projects and areas from every entry you sort or correct yourself. After a correction, entries that were sorted automatically are sorted again. No model is involved, so a screenshot with no text stays unsorted until you add a few words.
- **Sort with Claude** (optional, the Sorting button): each new entry, screenshots included, is read by Claude and sorted, and a screenshot gets a one-line description you can search. It runs `claude -p` from the Claude Code program on this computer (`app/claude.js`), so it uses the subscription signed in there, not an API key; an API key in the environment is not passed on. With this on, entry text and images go to Anthropic. If it fails three times it pauses and entries keep their rule-based sorting.
- **Phone** (optional, the Phone button): a Telegram bot you create with @BotFather. The app asks Telegram for new messages, so nothing is opened to the internet. Only the chat that sends the pairing code is listened to. Text, photos, files and voice notes are saved; the bot replies with where each one was sorted. The token is stored in `settings.json` in the record folder.
- **Bots** (optional, the Bots button; `app/bots.js`): give a project a folder and switch it on, and Claude Code works on tasks there unattended, on the subscription. Tasks come from you (`/do Project: task` in Telegram, the Bots panel, or "Give to a bot" on a to-do) or from a daily planner that reads the project's entries and proposes up to two tasks. "Ask me first" sends each proposal to Telegram with Do it / Skip buttons; "Run by itself" queues them. A bot is started with file tools only (read, search, edit, write): no shell, no network, no messages. In a git folder it works on its own `bot/...` branch, the app commits there and returns the folder to your branch; nothing is merged or pushed, and a folder with uncommitted changes is left alone. A folder without git gets read-only bots. There is a daily limit on runs and a pause switch. Each run ends with a report saved in the record and sent to Telegram; if the bot needs a decision, reply to that message and it continues.
- **Voice** (`app/voice.js`, `app/transcribe.py`): a voice note, audio file or short video is written out on this computer with the `faster-whisper` Python package, if it is installed. The entry is saved at once, the words are added as its text a moment later, and it is sorted again. The first run downloads the speech model once (`small`, about half a gigabyte). If a run on the graphics card crashes, it is tried again on the processor. Nothing is sent anywhere.
- **Usage split**: rules sort every entry for free. Claude is asked only when the rules are unsure or there is an image (switchable to every entry in Sorting), and a pause after failures lifts by itself after an hour. A **Test Claude** button checks that Claude Code answers on this computer. The brief, `/open`, `/find`, `/status` and `/chats` use no model. Grok is not called by the app: `/grok topic` writes a research request to forward to your own Grok bot, and a reply that starts with `BRIEF · title` plus `Project:` / `Area:` / `Tags:` lines files itself with no model call.
- **Projects from folders**: every folder beside the app is a project. `/projects` lists them and `/bot Name ask` switches a project's bots on using that folder.
- **Chats** (the Chats button; `app/chats.js`): reads the Claude Code sessions on this computer (`<home>/.claude/projects`), start and end of each file only, and lists the ones that have gone quiet and are not finished, with what each is waiting on and the command to reopen it. With Sorting with Claude on, Claude reads each chat's last turns to say where it stands. In Telegram: `/chats`, `/chat N`, `/dead N`, `/snooze N 7`. The session files are never changed.
- **Daily brief** on Telegram at the hour you choose: what is open, what waits for you, what bots did, which projects have gone quiet. Commands: `/open`, `/done N`, `/brief`, `/bots`, `/do`, `/pause`, `/resume`.
- **Always on** (Windows): `autostart-on.cmd` starts the app hidden at every sign-in, `stop.cmd` stops it, `autostart-off.cmd` undoes it.
- **Open**: to-dos and questions that are not done, with a tick to close them, and your projects by last activity.
- **Find**: search and a feed by day, with edit and delete. Delete removes the entry's lines and files for good and leaves a dated gap.
- **Field**: `http://localhost:4317/field` is the particle view of your own record, one speck per entry, with every shape, layout and control of the mockup. Entries that share a tag are linked.
- **Where it lives**: a `2ndbrain-record` folder next to this repository (change it with `--dir`), never inside it, so it cannot be pushed by accident. `log/YYYY-MM.jsonl` is an append-only list of events; `files/` holds attachments.
- **Private by construction**: the server listens on this computer only, refuses requests addressed to any other host name, and refuses writes that do not come from its own pages.

`app/field/` holds the source of the Field; `node app/build-demo.js` rebuilds the example-data demo below from it.

## Dashboard mockup

`second-brain-os.html` is a clickable mockup of the whole system on generated example data (80,000 items). Open it in a browser; the Field needs WebGL2.

- **Now**: open sessions and one card per project (waiting on you, running, stalled, done).
- **Field**: every item is a speck. Pick a **shape** (Neuron, Galaxy, Sunflower, Orbit, Globe, Shell, Nebula, Body, Block) and a **layout** (Whole, Groups, Table); every shape works in every layout. Group by area, project, source, type, status or year.
- **Sunflower**: a Fibonacci seed head. The k-th item by date sits k golden-angle turns (137.5°) round and √k out, so every item gets the same room and time reads outward like tree rings. Whole draws one ring per year, so ring width shows how much each year added. The thread lines join item k to item k + F for Fibonacci F, which are the spirals the eye picks out.
- **Body**: a human nervous system (brain, spinal cord, ribs, arms to the fingers, legs to the toes), and always one body. *Whole*: time runs down it; the newest fifth of the record is the brain, the rest fills the nerves evenly, oldest at the toes. *Groups*: the first group is the brain and each other group owns a stretch of the body below it. *Table*: the same stretches, each split left to right by a second property, which colour shows.
- **Pick and ask**: click an item to pick it. Everything else dims and only the item, its links and its suggested links stay lit. Pick up to eight; each shows as a chip you can remove. A small toolbar on the last pick has Open, To AI, Zoom and remove. **To AI** puts the picked items in an Ask tray: in the published Claude artifact the question goes to Claude on the viewer's account, and anywhere else the prompt can be copied. **Suggested links** are drawn dashed: items that are not linked yet but probably belong together (a simple rule in this mockup).
- **Colour by**: colour can follow the grouping or a property of its own (group by project, colour by source). The legend, legend filters and per-group colours follow whatever colour stands for. In Table, **Swap** exchanges rows and columns.
- **Colour**: palettes (Aurora, Ember, Orchid, Glacier, Starlight, Spectrum), a custom two-colour palette, a colour of your own for any group from the legend, and a Heat mode. The look is remembered in the browser.
- **Record size**: shrink the record from 80,000 items down to 100 to see how it looks when you are starting out. **Play growth** (`G`) adds the items in date order, and `H` hides the interface for recording.
- **Scan**: a slice that sweeps through the picture and lights only the items inside it. A slice viewer shows that slice straight on, with its item count and date range. The whole Body opens with the scan running.
- **Forces**: swirl, turbulence, breathe and spread act on each body about its own centre, plus drift and pulses. Hover, labels and links follow the moving items. Tightly packed views are dimmed automatically so they do not burn out.
- **Controls**: drag to move, right-drag (or Shift-drag) to rotate, scroll to zoom to the cursor, `R` to stop or start rotation, click an item to pick it, Esc to clear. On touch: one finger moves, two fingers zoom and rotate.
- **Timeline**, **Projects**, **Inbox**, **Sources**, and search with `⌘K`.

## Particle field versions

| File | Look | Particles | Motion |
|---|---|---|---|
| `particle-field-v5.html` (current) | Polished nervous system: each domain owns a coloured body band, hubs in the brain, connectors on the cord | 400k default, up to 1M | Computed on the GPU |
| `particle-field-v4.html` | First nervous-system layout, single green palette | 400k default, up to 1M | Computed on the GPU |
| `particle-field-v3.html` | One dense, matte, sculpted dust mass | 400k default, up to 1M | Computed on the GPU |
| `particle-field-v2.html` | Bright bloomed web of small galaxies | 80k default, up to 150k | CPU simulation in a worker |

## Run it

Open either file in a current Chrome, Edge, Firefox or Safari. That is all —
one file each, no build step, no network, no dependencies. They need WebGL2.

## Controls

| Input | Action |
|---|---|
| Drag | Orbit |
| Scroll / pinch | Zoom |
| Right-drag, Shift-drag, two-finger drag | Pan |
| Hover | Tooltip for the unit or cluster under the cursor |
| Click / tap | Select a cluster (and the unit you hit); opens the inspector |
| Double-click | Dive into a cluster; on empty space, reset the view |
| `Space` | Pause |
| `R` | Reset view |
| `L` | Toggle labels |
| `H` | Hide all UI |
| `/` | Search clusters |
| `Esc` | Deselect |

v5 adds **Colour range** (mono green ↔ one hue per domain), **Hue shift**,
**Nerve signal**, and a domain legend in the header: click a chip to isolate
that domain. Hover now works along the nerves themselves.

v4 adds an **Anatomy** slider (off ↔ nerves) above the v3 sliders; it opens in
the nervous-system layout.

v3 sliders: form (single mass ↔ separated web), density, cloud size, glow,
exposure, grain size, colour temperature (moss → leaf → ice), repulsion, link
tension, swirl, turbulence, strand flow, time. In v3, hover identifies clusters
only; click a cluster to pick the unit under the cursor.

v2 sliders: density, glow, exposure, point size, colour temperature, core
gravity, web pull, repulsion, link tension, spiral arms, turbulence, time.

## URL parameters

| Parameter | Effect |
|---|---|
| `?n=60000` | Starting particle count |
| `?form=0.3` | v3/v4: starting form, 0 (mass) to 1 (web) |
| `?anat=0` | v4/v5: starting anatomy morph, 0 (off) to 1 (nervous system) |
| `?range=0` | v5 only: starting colour range, 0 (mono green) to 1 (full) |
| `?seed=12` | Which field to generate |
| `?q=0.7` | Lock render resolution scale (disables adaptive scaling) |
| `?ui=0` | Start with UI hidden |

Default counts — v3: 120k on phones / touch devices, 250k on machines with
four or fewer cores, 400k otherwise. v2: 24k / 48k / 80k.

## Notes

The graph is synthetic demo data. See `AUDIT.md` for the audit of the original
prototype, how each version works, measurements, and known limitations.
