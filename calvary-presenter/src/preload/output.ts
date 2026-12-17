import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { OutputApi, Unsubscribe } from '../shared/api';
import { IPC } from '../shared/ipc';

/**
 * Output window bridge: read-only. Output windows can receive presentation
 * state and their own configuration, and nothing else. Their role is decided
 * by the main process from the sender, not by anything the page claims.
 */
function subscribe<T>(channel: string, listener: (payload: T) => void): Unsubscribe {
  const handler = (_event: IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const api: OutputApi = {
  hello: () => ipcRenderer.invoke(IPC.outputHello),
  onState: (listener) => subscribe(IPC.presentationState, listener),
  onConfig: (listener) => subscribe(IPC.outputConfig, listener),
};

contextBridge.exposeInMainWorld('calvaryOutput', api);
