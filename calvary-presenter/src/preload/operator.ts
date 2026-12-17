import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { OperatorApi, Unsubscribe } from '../shared/api';
import { IPC } from '../shared/ipc';

/**
 * Operator console bridge. Exposes named, typed functions only; the renderer
 * never sees ipcRenderer itself. All arguments are validated again in main.
 */
function subscribe<T>(channel: string, listener: (payload: T) => void): Unsubscribe {
  const handler = (_event: IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const api: OperatorApi = {
  presentation: {
    getState: () => ipcRenderer.invoke(IPC.presentationGetState),
    command: (command) => ipcRenderer.invoke(IPC.presentationCommand, command),
    onState: (listener) => subscribe(IPC.presentationState, listener),
  },
  library: {
    listServices: () => ipcRenderer.invoke(IPC.libraryListServices),
    getDeck: (serviceId) => ipcRenderer.invoke(IPC.libraryGetDeck, serviceId),
  },
  displays: {
    list: () => ipcRenderer.invoke(IPC.displaysList),
    identify: () => ipcRenderer.invoke(IPC.displaysIdentify),
    onChange: (listener) => subscribe(IPC.displaysChanged, listener),
  },
  outputs: {
    list: () => ipcRenderer.invoke(IPC.outputsList),
    update: (role, patch) => ipcRenderer.invoke(IPC.outputsUpdate, role, patch),
    onChange: (listener) => subscribe(IPC.outputsChanged, listener),
  },
  settings: {
    getLogo: () => ipcRenderer.invoke(IPC.settingsGetLogo),
    setLogo: (logo) => ipcRenderer.invoke(IPC.settingsSetLogo, logo),
  },
  app: { getInfo: () => ipcRenderer.invoke(IPC.appGetInfo) },
  log: (level, message) => ipcRenderer.send(IPC.log, { level, message: String(message).slice(0, 4000) }),
};

contextBridge.exposeInMainWorld('calvary', api);
