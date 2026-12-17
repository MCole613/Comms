# Calvary Presenter

Local-first presentation software for churches: an operator console that drives
**audience**, **stage** and **livestream** outputs on separate displays. Runs
entirely offline; no account, server or internet connection is needed.

> **Status: Phase 1 (foundation).** Multi-display output engine, presentation
> engine, database and operator console. Song/slide editing, media, themes and
> iPad remote control are later phases.

## Requirements

| Tool | Version | Notes |
| --- | --- | --- |
| macOS | 12 Monterey or later (Electron 45 minimum), Apple silicon or Intel | Primary target |
| Node.js | 22.13 or later (22 LTS recommended) | `node -v` |
| npm | 10 or later | ships with Node |
| Git | any recent | |
| Xcode | **not required** | SQLite uses a prebuilt binary; nothing is compiled |

Install Node from [nodejs.org](https://nodejs.org) or with Homebrew: `brew install node@22`.

## Getting started

```bash
cd calvary-presenter
npm install          # downloads Electron (~100 MB) on first run
npm start            # launches the app with hot reload
```

On first launch the app creates its library and adds two sample services
(Sunday Morning Worship, Wednesday Night Prayer) with public-domain hymns and
King James scripture.

### Using it

1. The console opens on your main display.
2. In **Outputs** (right panel), pick a display for **Audience** and switch it on.
   Do the same for **Stage**. **Livestream** opens as a resizable window for OBS
   *Window Capture*.
3. Use **Next / Previous**, click any slide, or the keyboard:

| Key | Action |
| --- | --- |
| → · Space · ↓ · Page Down | Next slide |
| ← · ↑ · Page Up | Previous slide |
| B | Black screen (toggle) |
| C | Clear text (toggle) |
| L | Logo screen (toggle) |
| Esc | Back to live |
| ⌘1 / ⌘2 / ⌘3 | Audience / Stage / Livestream output on/off |
| ⌘I | Identify displays |
| ⌘→ / ⌘← | Next / previous (works from any app window) |

Slide keys also work when an output window has focus.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Run in development (Vite dev server, renderer hot reload) |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Build a test package and run the Playwright end-to-end suite |
| `npm run typecheck` | TypeScript type check |
| `npm run package` | Build an unsigned app into `out/` |
| `npm run make` | Build distributables (`.zip`, and `.dmg` on macOS) into `out/make/` |
| `npm run db:generate` | Create a migration after editing `src/main/db/schema.ts` |

On Linux (CI), run the end-to-end suite inside a virtual display wide enough for
three simulated monitors:

```bash
xvfb-run -a -s "-screen 0 5760x1080x24" npm run test:e2e
```

## Where data lives

| | macOS |
| --- | --- |
| Library (SQLite) | `~/Library/Application Support/Calvary Presenter/calvary-presenter.db` |
| Logs | `~/Library/Logs/Calvary Presenter/main.log` (Help → Open Log Folder) |
| Pre-migration backups | next to the library: `calvary-presenter.db.before-migration-<time>.bak` |

The app never deletes the library. Before any schema upgrade it writes a full
backup copy first.

## Simulating multiple displays

With one monitor you can still exercise the multi-display engine:

```bash
CALVARY_SIMULATED_DISPLAYS='[
  {"id":1,"label":"Built-in","bounds":{"x":0,"y":0,"width":1440,"height":900},"primary":true},
  {"id":2,"label":"Projector","bounds":{"x":960,"y":580,"width":480,"height":270}}
]' npm start
```

See [docs/MULTI_DISPLAY_TESTING.md](docs/MULTI_DISPLAY_TESTING.md) for the full
test strategy, including the hardware checklist for a real Mac with projectors.

## Project layout

```
src/
  shared/      Types, Zod schemas, presentation reducer, display placement, keymap (no Electron imports)
  main/        Electron main process
    db/        Drizzle schema, client (migrations + backup), repositories, first-run seed
    displays/  DisplayManager + system/simulated display sources
    outputs/   OutputWindowManager (audience / stage / livestream windows)
    presentation/  PresentationEngine (single source of truth)
    ipc/       Validated IPC handlers
  preload/     operator.ts (operator API) · output.ts (read-only output API)
  renderer/    React UI: operator console, output views, shadcn/ui components
drizzle/       Generated SQL migrations (shipped with the app)
tests/unit     Vitest
tests/e2e      Playwright (drives the packaged app)
docs/          Architecture and testing notes
```

Architecture and decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
