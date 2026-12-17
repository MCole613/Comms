# Architecture

## Process model

```
┌───────────────────────── Electron main process ─────────────────────────┐
│                                                                          │
│  PresentationEngine ──state──► operator window + every output window     │
│        ▲  (single source of truth, pure reducer in src/shared)           │
│        │ commands (Zod-validated, operator window only)                  │
│                                                                          │
│  DisplayManager ──displays changed──► OutputWindowManager.reconcileAll() │
│  (system screen or simulated source)   (open / move / close windows)     │
│                                                                          │
│  SQLite (better-sqlite3 + Drizzle) · electron-log · application menu     │
└──────────────────────────────────────────────────────────────────────────┘
      │ preload/operator.ts                │ preload/output.ts (read-only)
┌─────▼──────────────┐   ┌──────────────┐ ┌──────────────┐ ┌───────────────┐
│ Operator console   │   │ Audience     │ │ Stage        │ │ Livestream    │
│ React + Zustand    │   │ output       │ │ output       │ │ output        │
└────────────────────┘   └──────────────┘ └──────────────┘ └───────────────┘
```

All four renderers load the same Vite bundle; `?role=` selects the view. The
role a window *acts* as is decided by the main process from the sender's
WebContents, never from anything the page claims.

## Decisions

### 1. One authoritative state, pushed to every window
`PresentationEngine` owns the only mutable presentation state. Transitions are
computed by a pure reducer (`src/shared/presentation.ts`) so they are unit-tested
without Electron. Each change bumps a `revision`; renderers ignore snapshots
older than the one they hold, so a late reply can never roll an output back.
Snapshots carry the current and next slide content, so outputs need no database
access.

### 2. Outputs are read-only
Output windows get `preload/output.ts`, which exposes `hello`, `onState` and
`onConfig` only. Every operator IPC handler checks the sender is the operator
window. Keyboard shortcuts on an output window are intercepted in the main
process (`before-input-event`), so outputs never need a command channel.

### 3. Display placement is a pure function with safety rules
`planPlacement()` (`src/shared/placement.ts`) decides, for one output, whether
to open, wait or stay closed, and where. `OutputWindowManager.reconcile()` applies
the plan and is called after every config change and display event. Rules:

* **Never relocate.** If an output's display disappears, the window is closed
  and the output shows *Waiting*. It is never moved to another screen, so a
  full-screen slide cannot land on the operator's laptop mid-service. It reopens
  automatically when the display returns.
* **Re-identify displays.** Display ids can change after sleep, reboot or
  reconnection, notably on macOS. A display is matched by id, then by a unique
  fingerprint (label + native resolution). Two identical monitors are never
  guessed between.
* **Protect the console.** A full-screen output assigned to the display holding
  the operator window opens windowed, with a warning.
* Connect/disconnect events are handled immediately; metric changes are
  debounced (300 ms) because macOS emits them in bursts.

### 4. Full screen without Spaces
On macOS, output windows use `setSimpleFullScreen`: borderless, covering the
menu bar on that display, with no Spaces animation and no separate desktop. On
other platforms they use regular full screen. A window is rebuilt, rather than
moved, when its display or mode changes; this is fast and avoids platform quirks
with moving full-screen windows.

### 5. Output windows keep rendering
`backgroundThrottling: false` keeps outputs live when covered by other windows
or captured by OBS. A crashed output renderer is reopened automatically (up to
three times a minute, then it shows an error and waits for the operator).

### 6. SQLite in the main process only
better-sqlite3 is synchronous and fast; all access is in the main process
behind repositories. Its JavaScript is bundled by Vite. Its **N-API** prebuilt
binaries ship as `Resources/prebuilds` and are loaded explicitly with
`process.dlopen`. N-API is ABI-stable, so no rebuild against Electron, no
compiler and no Xcode are needed (`rebuildConfig.onlyModules: []`).

### 7. Migrations never risk data
Drizzle Kit generates SQL migrations into `drizzle/`, shipped as
`Resources/drizzle`. On startup the app runs `quick_check`, and if migrations
are pending on an existing database it first writes a full copy with
`VACUUM INTO`. If opening fails, the app shows the error and exits **without
touching the file**. Settings that fail validation fall back to defaults and
are logged; the stored value is left in place. Sample data is seeded once and
never re-created if the church deletes it.

### 8. Security
`contextIsolation`, `sandbox` and no `nodeIntegration` for every window;
navigation, new windows, `<webview>` and all permission requests are denied; a
strict Content-Security-Policy is injected into production builds; Electron
fuses disable `RunAsNode`, `NODE_OPTIONS`, inspector flags and enable ASAR
integrity. The end-to-end build (`npm run package:e2e`, output in `out-e2e/`)
is the only build with the inspector fuse on, because Playwright needs it.

### 9. Local-first
No network access in Phase 1: no remote fonts, scripts or telemetry, and the
spell-checker dictionary download is disabled.

## Data model (Phase 1)

| Table | Purpose |
| --- | --- |
| `app_settings` | Key → JSON value (logo screen, last position, window bounds) |
| `display_configurations` | One row per output role: enabled, display id + fingerprint + label, full screen, window bounds, options |
| `services` | A service plan (name, scheduled time) |
| `service_items` | Ordered items in a service (song, scripture, sermon, announcement, custom) |
| `songs` | Reusable songs (title, author, copyright, CCLI number) |
| `slides` | Slide content; owned by exactly one song **or** one service item (CHECK constraint) |
| `media_assets` | Managed media files (not used by the UI yet) |
| `presentation_themes` | Text and background styling (not applied by the UI yet) |

Ids are UUID strings; timestamps are epoch milliseconds.

## Not in Phase 1 (by design)

* **Local network server / iPad remote.** It needs device pairing and
  authentication, so it is a Phase 2 design. No port is opened in Phase 1. The
  engine's command interface (`PresentationEngine.execute`) is the seam a
  WebSocket server will call, after the same Zod validation.
* Editing songs, slides and services; media playback; applying themes.
* Preview/program separation (loading a service changes what is live).
