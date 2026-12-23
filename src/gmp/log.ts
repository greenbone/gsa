/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {isDefined, isString} from 'gmp/utils/identity';

export type LogLevel = keyof typeof LogLevels;

export const DEFAULT_LOG_LEVEL = 'error';
export const LOG_LEVEL_DEBUG = 'debug';

const GREENBONE_GREEN = '#66c430';

export const LogLevels = {
  trace: 0,
  debug: 1,
  info: 2,
  warn: 3,
  error: 4,
  silent: 5,
};

const isValidLogLevel = (level: string) =>
  isString(level) && level.toLowerCase() in LogLevels;

const getLogLevel = (logLevel: string): number | undefined =>
  isValidLogLevel(logLevel) ? LogLevels[logLevel.toLowerCase()] : undefined;

function noop() {}

const errorLogArgs = (message: unknown, error: unknown) => {
  const operation = isString(message) ? message : 'An error occurred';
  const status: unknown =
    error instanceof Error
      ? Object.getOwnPropertyDescriptor(error, 'status')?.value
      : undefined;
  return typeof status === 'number' &&
    Number.isInteger(status) &&
    status >= 100 &&
    status <= 599
    ? [operation, {status}]
    : [operation];
};

export class Logger {
  readonly name: string;
  defaultLogValue!: number;
  logValue?: number;
  trace!: (...args: unknown[]) => void;
  debug!: (...args: unknown[]) => void;
  info!: (...args: unknown[]) => void;
  warn!: (...args: unknown[]) => void;
  error!: (message: string, error?: unknown) => void;

  constructor(name: string, level: LogLevel = DEFAULT_LOG_LEVEL) {
    this.name = name;
    this.setDefaultLevel(level);
  }

  _updateLogging(newLogValue: number) {
    for (const [logName, logValue] of Object.entries(LogLevels)) {
      if (logValue === LogLevels.silent) {
        continue;
      }

      this[logName] =
        logValue < newLogValue
          ? noop
          : (...args) => {
              // eslint-disable-next-line no-console
              return console[logName](
                '%c' + this.name,
                'color: ' + GREENBONE_GREEN,
                ...(logName === 'error'
                  ? errorLogArgs(args[0], args[1])
                  : args),
              );
            };
    }
  }

  setDefaultLevel(level: LogLevel) {
    let logValue = getLogLevel(level);

    if (!isDefined(logValue)) {
      console.error('Unknown logLevel ', level, ' for Logger ', this.name);
      logValue = LogLevels.silent;
    }

    this.defaultLogValue = logValue;

    if (!isDefined(this.logValue)) {
      this._updateLogging(logValue);
    }
  }

  setLevel(level: LogLevel) {
    let logValue = getLogLevel(level);

    if (!isDefined(logValue)) {
      console.error('Unknown logLevel ', level, ' for Logger ', this.name);
      logValue = LogLevels.silent;
    }

    this.logValue = logValue;

    this._updateLogging(logValue);
  }
}

export class RootLogger {
  level: LogLevel;
  loggers: Record<string, Logger>;

  constructor() {
    this.loggers = {};
    this.level = DEFAULT_LOG_LEVEL;
  }

  init({logLevel}) {
    return this.setDefaultLevel(logLevel);
  }

  setDefaultLevel(level: LogLevel) {
    if (isValidLogLevel(level)) {
      level = level.toLowerCase() as LogLevel;
      this.level = level;
      for (const logger of Object.values(this.loggers)) {
        logger.setDefaultLevel(level);
      }
      return true;
    }
    return false;
  }

  getLogger(name: string): Logger {
    name = isString(name) ? name : 'unknown';
    let logger = this.loggers[name];

    if (!isDefined(logger)) {
      logger = new Logger(name, this.level);
      this.loggers[name] = logger;
    }
    return logger;
  }
}

const logger = new RootLogger();

export default logger;
