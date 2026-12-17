import { app, Menu, shell, type MenuItemConstructorOptions } from 'electron';
import type { PresentationCommand } from '@shared/schemas';
import { OUTPUT_ROLES, OUTPUT_ROLE_LABELS, type OutputRole } from '@shared/types';

export interface MenuDeps {
  execute(command: PresentationCommand): void;
  isOutputEnabled(role: OutputRole): boolean;
  setOutputEnabled(role: OutputRole, enabled: boolean): void;
  showOperator(): void;
  identifyDisplays(): void;
  logFolder(): string;
}

/**
 * Application menu. Menu accelerators work whichever app window has focus.
 * Bare keys (arrows, space, B/C/L) are handled by the operator renderer and by
 * output windows directly, so they never fire while typing in a text field.
 */
export function buildMenu(deps: MenuDeps): void {
  const isMac = process.platform === 'darwin';
  const run = (command: PresentationCommand) => () => deps.execute(command);

  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'Presentation',
      submenu: [
        { label: 'Next Slide', accelerator: 'CmdOrCtrl+Right', click: run({ type: 'next' }) },
        { label: 'Previous Slide', accelerator: 'CmdOrCtrl+Left', click: run({ type: 'previous' }) },
        { type: 'separator' },
        { label: 'Black Screen', accelerator: 'CmdOrCtrl+Shift+B', click: run({ type: 'toggleMode', mode: 'black' }) },
        { label: 'Clear Text', accelerator: 'CmdOrCtrl+Shift+C', click: run({ type: 'toggleMode', mode: 'clear' }) },
        { label: 'Logo Screen', accelerator: 'CmdOrCtrl+Shift+L', click: run({ type: 'toggleMode', mode: 'logo' }) },
        { label: 'Return to Live', accelerator: 'CmdOrCtrl+Shift+Enter', click: run({ type: 'setMode', mode: 'live' }) },
      ],
    },
    {
      label: 'Outputs',
      submenu: [
        ...OUTPUT_ROLES.map(
          (role, i): MenuItemConstructorOptions => ({
            label: `${OUTPUT_ROLE_LABELS[role]} Output`,
            type: 'checkbox',
            checked: deps.isOutputEnabled(role),
            accelerator: `CmdOrCtrl+${i + 1}`,
            click: (item) => deps.setOutputEnabled(role, item.checked),
          }),
        ),
        { type: 'separator' },
        { label: 'Identify Displays', accelerator: 'CmdOrCtrl+I', click: () => deps.identifyDisplays() },
      ],
    },
    {
      label: 'View',
      submenu: [
        ...(app.isPackaged ? [] : [{ role: 'reload' as const }, { role: 'toggleDevTools' as const }]),
        { role: 'togglefullscreen' },
      ],
    },
    {
      role: 'windowMenu',
      submenu: [
        { label: 'Operator Console', accelerator: 'CmdOrCtrl+0', click: () => deps.showOperator() },
        { role: 'minimize' },
        ...(isMac ? [{ role: 'front' as const }] : []),
      ],
    },
    {
      role: 'help',
      submenu: [{ label: 'Open Log Folder', click: () => void shell.openPath(deps.logFolder()) }],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
