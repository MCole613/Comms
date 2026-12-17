/** IPC channel names. Every invoke channel is validated with Zod in src/main/ipc. */
export const IPC = {
  // operator → main (invoke)
  presentationGetState: 'presentation:get-state',
  presentationCommand: 'presentation:command',
  libraryListServices: 'library:list-services',
  libraryGetDeck: 'library:get-deck',
  displaysList: 'displays:list',
  displaysIdentify: 'displays:identify',
  outputsList: 'outputs:list',
  outputsUpdate: 'outputs:update',
  settingsGetLogo: 'settings:get-logo',
  settingsSetLogo: 'settings:set-logo',
  appGetInfo: 'app:get-info',
  log: 'app:log',
  // output → main (invoke)
  outputHello: 'output:hello',
  // main → renderers (send)
  presentationState: 'presentation:state',
  displaysChanged: 'displays:changed',
  outputsChanged: 'outputs:changed',
  outputConfig: 'output:config',
} as const;
