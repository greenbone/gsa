/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

import {beforeEach, describe, expect, test, testing} from '@gsa/testing';
import fs from 'node:fs';
import path from 'node:path';
import {
  handlePreloadError,
  registerPreloadReload,
} from 'web/utils/suricatoos-preload';

const MARK = 'sur-preload-reload';
const failure = () => new Event('vite:preloadError', {cancelable: true});

beforeEach(() => {
  sessionStorage.clear();
});

describe('handlePreloadError', () => {
  test('the first failure reloads the page', () => {
    const reload = testing.fn();
    const event = failure();
    expect(handlePreloadError(event, sessionStorage, reload, 1_000_000)).toBe(
      true,
    );
    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(sessionStorage.getItem(MARK)).toBe('1000000');
  });

  test('a failure right after the reload does not reload again, and the error shows', () => {
    sessionStorage.setItem(MARK, String(1_000_000 - 5_000));
    const reload = testing.fn();
    const event = failure();
    expect(handlePreloadError(event, sessionStorage, reload, 1_000_000)).toBe(
      false,
    );
    expect(reload).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  // A file that keeps failing (a deploy that is broken, a proxy that blocks it)
  // with a slow start, of more than 10 s between the reload and the failure,
  // would reload the tab without end with a short window.
  test.each([15_000, 5 * 60_000 - 1])(
    'a failure %i ms after the reload does not reload (a slow start)',
    elapsed => {
      sessionStorage.setItem(MARK, String(1_000_000 - elapsed));
      const reload = testing.fn();
      const event = failure();
      expect(handlePreloadError(event, sessionStorage, reload, 1_000_000)).toBe(
        false,
      );
      expect(reload).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    },
  );

  test('a failure more than 5 min after the reload reloads (the next deploy)', () => {
    sessionStorage.setItem(MARK, String(1_000_000 - (5 * 60_000 + 1)));
    const reload = testing.fn();
    expect(
      handlePreloadError(failure(), sessionStorage, reload, 1_000_000),
    ).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('a mark that is not a time does not stop the reload', () => {
    sessionStorage.setItem(MARK, 'sim');
    const reload = testing.fn();
    expect(
      handlePreloadError(failure(), sessionStorage, reload, 1_000_000),
    ).toBe(true);
  });

  test('without the session storage it does not reload: there would be no way to stop a loop', () => {
    const broken = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    } as unknown as Storage;
    const reload = testing.fn();
    const event = failure();
    expect(handlePreloadError(event, broken, reload, 1_000_000)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('the App.tsx', () => {
  // The App.tsx is not imported by the tests (it builds the Gmp and the store
  // when it loads), so it is read as text: the listener is turned on when the
  // module loads, before the first navigation, and not inside a component.
  test('turns the listener on, at the scope of the module', () => {
    const source = fs
      .readFileSync(path.join(process.cwd(), 'src/web/App.tsx'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    expect(source).toMatch(
      /^import \{registerPreloadReload\} from 'web\/utils\/suricatoos-preload';$/m,
    );
    expect(source).toMatch(/^registerPreloadReload\(window\);$/m);
  });
});

describe('registerPreloadReload', () => {
  test('turns the listener on, and the function it returns turns it off', () => {
    const reload = testing.fn();
    const win = Object.assign(new EventTarget(), {
      sessionStorage,
      location: {reload},
    }) as unknown as Window;
    const off = registerPreloadReload(win);

    const first = failure();
    win.dispatchEvent(first);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(first.defaultPrevented).toBe(true);

    sessionStorage.clear();
    off();
    const second = failure();
    win.dispatchEvent(second);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(second.defaultPrevented).toBe(false);
  });
});
