import log from 'electron-log/main';

/**
 * File + console logging. Files rotate at 5 MB and live in the OS log folder
 * (macOS: ~/Library/Logs/Calvary Presenter/main.log).
 */
export function initLogging(): typeof log {
  log.transports.file.level = 'info';
  log.transports.file.maxSize = 5 * 1024 * 1024;
  log.transports.console.level = process.env.NODE_ENV === 'production' ? 'warn' : 'info';
  log.errorHandler.startCatching({ showDialog: false });
  return log;
}

export function logFilePath(): string {
  return log.transports.file.getFile().path;
}

export const logger = log;
