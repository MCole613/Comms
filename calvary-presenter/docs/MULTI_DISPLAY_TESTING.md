# Multi-display test strategy

Real projectors are not always available while developing, so the display
engine is tested at three levels. **Only level 3 proves hardware behaviour.**

## Level 1 — unit tests (any machine)

`tests/unit/placement.test.ts` covers the placement rules: assignment by id,
re-identification by fingerprint after an id change, refusing to guess between
identical monitors, waiting instead of relocating on disconnect, protecting the
operator display, and saved window bounds.

```bash
npm test
```

## Level 2 — simulated displays (any machine, automated)

Setting `CALVARY_SIMULATED_DISPLAYS` replaces the OS display list with a JSON
description. Output windows are placed at those coordinates, and test hooks
(enabled only with `CALVARY_E2E=1`) can plug and unplug displays at runtime.
The Playwright suite drives the **packaged** app this way:

```bash
npm run test:e2e                                          # macOS
xvfb-run -a -s "-screen 0 5760x1080x24" npm run test:e2e   # Linux / CI
```

It checks: display detection; audience and stage opening on their own
displays at exact bounds; livestream opening windowed; no operator UI on
outputs; slide changes reaching all outputs at the same revision; black, clear
and logo; keys pressed on an output; disconnecting a display (output waits,
console stays responsive) and reconnecting it under a new id; full screen
refused on the console's display; renderer crash recovery; restart keeping
settings.

Manual use with one monitor:

```bash
CALVARY_SIMULATED_DISPLAYS='[
  {"id":1,"label":"Built-in","bounds":{"x":0,"y":0,"width":1440,"height":900},"primary":true},
  {"id":2,"label":"Projector","bounds":{"x":960,"y":580,"width":480,"height":270}}
]' npm start
```

The "projector" is a small region in the bottom-right corner of your real
screen, so its full-screen output is visible without covering the console. On
macOS, coordinates beyond the real screen are pulled back on-screen by the OS,
so exact-bounds assertions are only reliable under Xvfb.

**Limits of simulation:** it does not exercise macOS full-screen behaviour
(`setSimpleFullScreen`), real `display-added/removed` timing, Retina scaling,
mirroring, sleep/wake, or how macOS moves windows when a display disappears.

## Level 3 — hardware checklist (macOS, before each release)

Equipment: a Mac plus at least one external display (two for the full test).
HDMI/USB-C adapters that can be unplugged by hand. Run the packaged app
(`npm run package`, then open `out/Calvary Presenter-darwin-*/Calvary Presenter.app`).
Record macOS version, Mac model, displays and adapters.

| # | Step | Expected |
| --- | --- | --- |
| 1 | Launch with only the built-in display | Console opens; Displays lists 1 display |
| 2 | Connect display 2 | It appears in Displays within ~1 s |
| 3 | Identify | A large number appears on each display for 3 s |
| 4 | Assign Audience → display 2, switch on | Full screen on display 2, menu bar hidden there, no Spaces animation, console keeps focus |
| 5 | Assign Stage → display 3 (if present), switch on | Full screen on display 3 |
| 6 | Livestream on | Resizable window; OBS *macOS Screen Capture → Window* captures it, also when covered |
| 7 | Next/previous/click slides | All outputs change together, no visible lag |
| 8 | B, C, L, Esc | Audience black/cleared/logo; stage shows banner and keeps text |
| 9 | Unplug display 2 during a slide | Audience output disappears and does **not** appear on the laptop; card shows *Waiting*; console responsive |
| 10 | Plug display 2 back in | Audience output returns full screen on display 2 showing the current slide |
| 11 | Change display 2 resolution in System Settings | Output follows the new size |
| 12 | Set display 2 to **mirror** the built-in display | Output waits or uses the remaining display without covering the console |
| 13 | Sleep and wake the Mac | Outputs return to their displays |
| 14 | Quit (⌘Q) with outputs on | Confirmation; after relaunch outputs reopen on the same displays |
| 15 | Assign Audience to the console's display | Opens windowed with the warning |
| 16 | Check `~/Library/Logs/Calvary Presenter/main.log` | Every display change and output placement is logged |

Items 4, 9–13 cannot be verified by simulation. **As of Phase 1 they have not
been run on hardware.**
