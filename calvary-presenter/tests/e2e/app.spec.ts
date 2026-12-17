import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import {
  THREE_DISPLAYS,
  assignDisplay,
  hasWindow,
  hooks,
  launch,
  tempUserData,
  windowBounds,
  windowFor,
} from './helpers';

/**
 * Phase 1 acceptance tests, run against the packaged app with simulated
 * displays (see docs/MULTI_DISPLAY_TESTING.md). One app instance is shared
 * through the serial steps, then restarted to check persistence.
 */
test.describe.serial('Calvary Presenter Phase 1', () => {
  const userData = tempUserData();
  let app: ElectronApplication;
  let operator: Page;

  test.beforeAll(async () => {
    ({ app, operator } = await launch(userData));
  });

  test.afterAll(async () => {
    await app?.close().catch(() => {});
  });

  test('launches with the operator console and sample service', async () => {
    await expect(operator.getByTestId('service-name')).toHaveText('Sunday Morning Worship');
    await expect(operator.getByTestId('slide-counter')).toHaveText(/^1 \/ \d+$/);
    await expect(operator.getByTestId('current-caption')).toContainText('Welcome');
    await expect(operator.getByTestId('slide-thumb').first()).toBeVisible();
    expect(await operator.evaluate(() => typeof (window as { require?: unknown }).require)).toBe('undefined');
  });

  test('detects displays', async () => {
    const entries = operator.getByTestId('display-entry');
    await expect(entries).toHaveCount(3);
    await expect(entries.nth(1)).toContainText('Sanctuary Projector');
    await expect(entries.nth(0)).toContainText('Main');
  });

  test('opens the audience output full screen on its assigned display', async () => {
    await assignDisplay(operator, 'audience', 2);
    await operator.getByTestId('toggle-audience').click();
    const audience = await windowFor(app, 'audience');
    await expect(audience.getByTestId('output-audience')).toBeVisible();
    await expect(operator.getByTestId('output-card-audience')).toHaveAttribute('data-state', 'open');
    const bounds = (await windowBounds(app)).find((w) => w.role === 'audience')!.bounds;
    expect(bounds).toEqual(THREE_DISPLAYS[1]!.bounds);
  });

  test('opens the stage output on its own display', async () => {
    await assignDisplay(operator, 'stage', 3);
    await operator.getByTestId('toggle-stage').click();
    const stage = await windowFor(app, 'stage');
    await expect(stage.getByTestId('output-stage')).toBeVisible();
    const bounds = (await windowBounds(app)).find((w) => w.role === 'stage')!.bounds;
    expect(bounds).toEqual(THREE_DISPLAYS[2]!.bounds);
  });

  test('opens the livestream output as a capture window', async () => {
    await operator.getByTestId('toggle-livestream').click();
    const livestream = await windowFor(app, 'livestream');
    await expect(livestream.getByTestId('output-livestream')).toBeVisible();
    const bounds = (await windowBounds(app)).find((w) => w.role === 'livestream')!.bounds;
    // Windowed, 16:9, on the primary display.
    expect(bounds.width).toBeLessThan(1920);
    expect(Math.abs(bounds.width / bounds.height - 16 / 9)).toBeLessThan(0.02);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(1920);
  });

  test('the operator console never appears on an output', async () => {
    const roles = (await windowBounds(app)).map((w) => w.role).sort();
    expect(roles).toEqual(['audience', 'livestream', 'operator', 'stage']);
    for (const role of ['audience', 'stage', 'livestream']) {
      const page = await windowFor(app, role);
      await expect(page.getByTestId('operator')).toHaveCount(0);
      // Output windows get the read-only bridge only.
      expect(await page.evaluate(() => typeof (window as { calvary?: unknown }).calvary)).toBe('undefined');
    }
  });

  test('outputs render independently for their role', async () => {
    const audience = await windowFor(app, 'audience');
    const stage = await windowFor(app, 'stage');
    const livestream = await windowFor(app, 'livestream');
    await expect(audience.getByTestId('slide-face')).toBeVisible();
    await expect(stage.getByTestId('stage-next')).toBeVisible();
    await expect(livestream.getByTestId('livestream-bg')).toBeVisible();
    await expect(audience.getByTestId('stage-next')).toHaveCount(0);
  });

  test('advancing a slide updates every output', async () => {
    const audience = await windowFor(app, 'audience');
    const stage = await windowFor(app, 'stage');
    const livestream = await windowFor(app, 'livestream');

    await operator.getByTestId('next').click();
    await operator.keyboard.press('ArrowRight');
    const state = await hooks(app, (h) => h.state());
    expect(state.currentIndex).toBe(2);
    const title = state.current!.title;

    await expect(operator.getByTestId('slide-counter')).toHaveText(/^3 \//);
    await expect(audience.getByTestId('slide-title')).toHaveText(title);
    await expect(stage.getByTestId('stage-current')).toHaveText(title);
    await expect(livestream.getByTestId('livestream-text')).toHaveText(title.replace(/\n/g, ' '));
    for (const page of [audience, stage, livestream]) {
      await expect(page.locator('[data-revision]')).toHaveAttribute('data-revision', String(state.revision));
    }

    // Direct selection.
    await operator.locator('[data-testid="slide-thumb"][data-index="5"]').click();
    const selected = await hooks(app, (h) => h.state());
    expect(selected.currentIndex).toBe(5);
    await expect(audience.getByTestId('slide-title')).toHaveText(selected.current!.title);

    await operator.getByTestId('previous').click();
    await expect(operator.getByTestId('slide-counter')).toHaveText(/^5 \//);
  });

  test('black screen and clear screen', async () => {
    const audience = await windowFor(app, 'audience');
    const stage = await windowFor(app, 'stage');
    const livestream = await windowFor(app, 'livestream');

    await operator.getByTestId('mode-black').click();
    await expect(audience.getByTestId('black')).toBeVisible();
    await expect(audience.getByTestId('slide-title')).toHaveCount(0);
    // Stage does not follow black by default: performers keep their text.
    await expect(stage.getByTestId('stage-banner')).toHaveText('AUDIENCE BLACK');
    await expect(stage.getByTestId('stage-current')).toBeVisible();
    await expect(livestream.getByTestId('livestream-text')).toHaveCount(0);

    await operator.keyboard.press('b');
    await expect(audience.getByTestId('slide-title')).toBeVisible();

    await operator.getByTestId('mode-clear').click();
    await expect(audience.getByTestId('slide-face')).toBeVisible();
    await expect(audience.getByTestId('slide-title')).toHaveCount(0);
    await expect(stage.getByTestId('stage-banner')).toHaveText('TEXT CLEARED');

    // Navigating out of "clear" goes back to live text.
    await operator.keyboard.press('ArrowRight');
    await expect(audience.getByTestId('slide-title')).toBeVisible();

    await operator.getByTestId('mode-logo').click();
    await expect(audience.getByTestId('logo-face')).toBeVisible();
    await operator.keyboard.press('Escape');
    await expect(audience.getByTestId('slide-face')).toBeVisible();
    await expect(operator.getByTestId('mode-badge')).toHaveText('Live');
  });

  test('keys pressed on an output window control the presentation', async () => {
    // Playwright's own key presses bypass Electron's input pipeline, so send a
    // native key event to the audience window from the main process instead.
    await windowFor(app, 'audience');
    const before = await hooks(app, (h) => h.state());
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('role=audience'))!;
      win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Right' });
      win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Right' });
    });
    await expect.poll(async () => (await hooks(app, (h) => h.state())).currentIndex).toBe(before.currentIndex + 1);
  });

  test('stays responsive when an output display is disconnected, and recovers', async () => {
    await operator.locator('#logo-name').fill('Calvary Community Church');
    await operator.getByTestId('logo-save').click();

    // Unplug the projector.
    await hooks(app, (h, list) => h.setSimulatedDisplays(list as never), [THREE_DISPLAYS[0], THREE_DISPLAYS[2]]);
    await expect.poll(() => hasWindow(app, 'audience')).toBe(false);
    await expect(operator.getByTestId('output-card-audience')).toHaveAttribute('data-state', 'waiting');
    await expect(operator.getByTestId('status-audience')).toContainText('disconnected');
    await expect(operator.getByTestId('display-entry')).toHaveCount(2);
    // The audience output was NOT moved onto another screen.
    expect((await windowBounds(app)).map((w) => w.role).sort()).toEqual(['livestream', 'operator', 'stage']);

    // Operator and remaining outputs keep working.
    const stage = await windowFor(app, 'stage');
    const before = await hooks(app, (h) => h.state());
    await operator.getByTestId('previous').click();
    const after = await hooks(app, (h) => h.state());
    expect(after.currentIndex).toBe(before.currentIndex - 1);
    await expect(stage.getByTestId('stage-current')).toHaveText(after.current!.title);

    // Plug it back in; the OS gives it a new id, so it is matched by name + resolution.
    const reconnected = { ...THREE_DISPLAYS[1]!, id: 22 };
    await hooks(app, (h, list) => h.setSimulatedDisplays(list as never), [THREE_DISPLAYS[0], reconnected, THREE_DISPLAYS[2]]);
    const audience = await windowFor(app, 'audience');
    await expect(audience.getByTestId('slide-title')).toHaveText(after.current!.title);
    await expect(operator.getByTestId('output-card-audience')).toHaveAttribute('data-state', 'open');
    const bounds = (await windowBounds(app)).find((w) => w.role === 'audience')!.bounds;
    expect(bounds).toEqual(reconnected.bounds);
  });

  test('a full-screen output never covers the operator display', async () => {
    await assignDisplay(operator, 'stage', 1);
    await expect(operator.getByTestId('status-stage')).toContainText('operator console');
    await expect
      .poll(async () => (await windowBounds(app)).find((w) => w.role === 'stage')?.bounds.width ?? 9999)
      .toBeLessThan(1920);
    await assignDisplay(operator, 'stage', 3);
    await expect.poll(async () => (await windowBounds(app)).find((w) => w.role === 'stage')?.bounds.x).toBe(3840);
  });

  test('an output whose renderer crashes is reopened automatically', async () => {
    const state = await hooks(app, (h) => h.state());
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('role=audience'))!;
      win.webContents.forcefullyCrashRenderer();
    });
    await expect
      .poll(async () => {
        const page = app.windows().find((w) => !w.isClosed() && w.url().includes('role=audience'));
        return page ? page.getByTestId('output-audience').getAttribute('data-revision').catch(() => null) : null;
      }, { timeout: 15_000 })
      .toBe(String(state.revision));
    await expect(operator.getByTestId('output-card-audience')).toHaveAttribute('data-state', 'open');
  });

  test('restarts without losing settings', async () => {
    const before = await hooks(app, (h) => h.state());
    await app.close();

    ({ app, operator } = await launch(userData));
    const after = await hooks(app, (h) => h.state());
    expect(after.currentIndex).toBe(before.currentIndex);

    const outputs = await hooks(app, (h) => h.outputs());
    expect(outputs.every((o) => o.config.enabled)).toBe(true);
    await windowFor(app, 'audience');
    await windowFor(app, 'stage');
    await windowFor(app, 'livestream');
    await expect(operator.getByTestId('output-card-audience')).toHaveAttribute('data-state', 'open');
    const audienceBounds = (await windowBounds(app)).find((w) => w.role === 'audience')!.bounds;
    expect(audienceBounds.x).toBe(1920);
    await expect(operator.locator('#logo-name')).toHaveValue('Calvary Community Church');

    await operator.getByTestId('mode-logo').click();
    const audience = await windowFor(app, 'audience');
    await expect(audience.getByTestId('logo-face')).toContainText('Calvary Community Church');
  });

  test('turning an output off closes its window', async () => {
    await operator.getByTestId('toggle-livestream').click();
    await expect.poll(() => hasWindow(app, 'livestream')).toBe(false);
    await expect(operator.getByTestId('output-card-livestream')).toHaveAttribute('data-state', 'disabled');
  });
});
