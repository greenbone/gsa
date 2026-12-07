/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// After a deploy, and after a rollback, the entry script of the image deletes the
// JavaScript of the version before, and a tab still open on that version asks
// for a chunk that no longer exists when it navigates (a tab left on the login
// too). Vite then dispatches vite:preloadError, in the legacy build as well. The
// page reloads once, to the version in use; a failure right after that reload
// does not reload again, and the error shows (docs/gsa-identidade-design.md,
// §6.2, "Partida").

const MARK = 'sur-preload-reload';
// Long enough for a slow start (a slow network, a busy host) between the reload
// and the failure: with a file that keeps failing (a deploy that is broken, a
// proxy that blocks it), a short window would reload the tab without end. Two
// deploys within it are rare: the tab then shows the error and is reloaded by
// hand.
const WINDOW_MS = 5 * 60_000;

/**
 * Reloads the page on the first failure to load a chunk: marks the time in the
 * session storage, cancels the error and calls reload, and returns true. Within
 * 5 min of a mark it does nothing and returns false, so there is no loop. The
 * mark holds the time, and not a flag: with a flag the tab would not reload at
 * the next deploy. Without the session storage it does nothing: there would be
 * no way to stop a loop.
 */
export const handlePreloadError = (
  event: Event,
  storage: Storage,
  reload: () => void,
  now: number,
): boolean => {
  try {
    const raw = storage.getItem(MARK);
    const last = raw === null ? NaN : Number(raw);
    if (Number.isFinite(last) && now >= last && now - last <= WINDOW_MS) {
      return false;
    }
    storage.setItem(MARK, String(now));
  } catch {
    return false;
  }
  event.preventDefault();
  reload();
  return true;
};

/**
 * Turns on, in the window, the listener of vite:preloadError that calls
 * handlePreloadError, and returns the function that turns it off.
 */
export const registerPreloadReload = (win: Window): (() => void) => {
  const listener = (event: Event) => {
    let storage: Storage;
    try {
      storage = win.sessionStorage;
    } catch {
      return;
    }
    handlePreloadError(event, storage, () => win.location.reload(), Date.now());
  };
  win.addEventListener('vite:preloadError', listener);
  return () => win.removeEventListener('vite:preloadError', listener);
};
