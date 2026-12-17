import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/ipc';
import {
  LogoSettingsSchema,
  OutputConfigPatchSchema,
  OutputRoleSchema,
  PresentationCommandSchema,
  RendererLogSchema,
} from '@shared/schemas';
import type { OutputHello } from '@shared/api';
import type { AppInfo } from '@shared/types';
import type { Logger } from '../db/client';
import type { LibraryRepository } from '../db/repositories/library';
import type { DisplayManager } from '../displays/DisplayManager';
import type { OutputWindowManager } from '../outputs/OutputWindowManager';
import type { PresentationEngine } from '../presentation/PresentationEngine';

export interface IpcDeps {
  engine: PresentationEngine;
  library: LibraryRepository;
  displays: DisplayManager;
  outputs: OutputWindowManager;
  logger: Logger;
  isOperator(contents: WebContents): boolean;
  appInfo(): AppInfo;
}

class ForbiddenError extends Error {}

/** Errors that are safe to show the operator. Anything else is logged and replaced. */
function publicMessage(error: unknown): string {
  if (error instanceof z.ZodError) return 'The request was not valid.';
  if (error instanceof Error && error.message.length < 200) return error.message;
  return 'Something went wrong. Details are in the log.';
}

/**
 * All renderer → main calls. Operator channels reject any sender that is not
 * the operator window; output windows get a single read-only channel.
 */
export function registerIpc(deps: IpcDeps): () => void {
  const { engine, library, displays, outputs, logger } = deps;
  const channels: string[] = [];

  function operator<A extends unknown[], R>(
    channel: string,
    handler: (...args: A) => R | Promise<R>,
  ): void {
    channels.push(channel);
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]) => {
      if (!deps.isOperator(event.sender)) {
        logger.warn(`Rejected ${channel} from non-operator window ${event.sender.id}`);
        throw new ForbiddenError('Not allowed');
      }
      try {
        return await handler(...(args as A));
      } catch (error) {
        logger.error(`IPC ${channel} failed`, error);
        throw new Error(publicMessage(error));
      }
    });
  }

  operator(IPC.presentationGetState, () => engine.getSnapshot());
  operator(IPC.presentationCommand, (raw: unknown) =>
    engine.execute(PresentationCommandSchema.parse(raw)),
  );
  operator(IPC.libraryListServices, () => library.listServices());
  operator(IPC.libraryGetDeck, (id: unknown) => library.getDeck(z.string().min(1).max(64).parse(id)));
  operator(IPC.displaysList, () => displays.list());
  operator(IPC.displaysIdentify, () => outputs.identify());
  operator(IPC.outputsList, () => outputs.views());
  operator(IPC.outputsUpdate, (role: unknown, patch: unknown) =>
    outputs.update(OutputRoleSchema.parse(role), OutputConfigPatchSchema.parse(patch)),
  );
  operator(IPC.settingsGetLogo, () => engine.getLogo());
  operator(IPC.settingsSetLogo, (raw: unknown) => engine.setLogo(LogoSettingsSchema.parse(raw)));
  operator(IPC.appGetInfo, () => deps.appInfo());

  channels.push(IPC.log);
  ipcMain.on(IPC.log, (event, raw: unknown) => {
    if (!deps.isOperator(event.sender)) return;
    const parsed = RendererLogSchema.safeParse(raw);
    if (parsed.success) logger[parsed.data.level](`[operator] ${parsed.data.message}`);
  });

  channels.push(IPC.outputHello);
  ipcMain.handle(IPC.outputHello, (event): OutputHello => {
    const role = outputs.roleForWebContents(event.sender);
    if (!role) throw new ForbiddenError('Not an output window');
    return { role, config: outputs.config(role), state: engine.getSnapshot() };
  });

  return () => {
    for (const channel of channels) {
      ipcMain.removeHandler(channel);
      ipcMain.removeAllListeners(channel);
    }
  };
}
