/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useLayoutEffect, useSyncExternalStore} from 'react';

// The stack: the identifiers of the mounted dialogs, in the order they mounted;
// the last one is the dialog on top. The order is the one of mounting, and a
// dialog drawn inside another mounts one cycle after it only because the Portal
// of Mantine draws its children after it mounts. Without that, React would run
// the effect of the inner dialog before the one of the outer, and the stack would
// come out inverted (§6.2 of the design).
let stack: string[] = [];
// Suricatoos: the element of origin, the one that had the focus when a dialog
// entered the empty stack, kept in the layout effect, before the trap of Mantine
// takes the focus to the dialog. There, the element that had the focus still has
// it, also a row icon that becomes disabled in the same commit in which the
// dialog mounts, as in the edit of a task (measured in Chrome, on a bench page,
// on 07/12/2026). The disabled element is kept all the same: the icon is
// enabled again before the dialog closes, and leaving it out here would send
// the focus to the page. A row icon whose action waits for the server loses
// the focus before the dialog mounts, and the focus still goes to the page
// when the dialog closes (a limit of §6.2 of the design). When the last dialog
// leaves, the focus goes back to the element of origin at once: in a commit in
// which a dialog closes and another opens, the stack is empty for an instant,
// and a return on a timer would come after the new dialog took the focus, and
// would take it away from it. With dialogs still open, nothing changes
// (the F4). An element that left the page is skipped, and the browser ignores
// the focus() of one still disabled: the focus stays on the page
// (document.body), as before this change (§6.2 of the design).
let origin: HTMLElement | null = null;
const subscribers = new Set<() => void>();

const subscribe = (subscriber: () => void) => {
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
  };
};

// A new array, then the warning: a dialog below that is not drawn again still
// learns that it is, or is no longer, the one on top.
const change = (next: string[]) => {
  stack = next;
  subscribers.forEach(subscriber => subscriber());
};

/**
 * True while the dialog that calls it is the dialog on top: the last one
 * mounted among those still mounted. The dialog enters the stack in a layout
 * effect, before the screen is painted, so that the one below loses the Esc
 * before that (with a passive effect, both would keep it for an instant). On the
 * first render the hook gives false, and the render that gives true can come
 * after the screen is painted when the dialog opens outside of an event (after a
 * request): for that instant no dialog closes on Esc, and none closes the wrong
 * one. When the last dialog leaves the stack, the hook also gives the focus
 * back to the element of origin (see origin, above).
 */
const rootIndex = (id: string) =>
  [...document.querySelectorAll('.mantine-Modal-root')].findIndex(
    root => root.getAttribute('data-suricatoos-dialog-id') === id,
  );

const byDocumentOrder = (a: string, b: string) => {
  const indexA = rootIndex(a);
  const indexB = rootIndex(b);
  const orderA = indexA === -1 ? Number.MAX_SAFE_INTEGER : indexA;
  const orderB = indexB === -1 ? Number.MAX_SAFE_INTEGER : indexB;
  return orderA - orderB;
};

const useIsTopDialog = (id: string): boolean => {
  useLayoutEffect(() => {
    if (stack.length === 0) {
      const active = document.activeElement;
      origin =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
    }
    change([...stack, id].sort(byDocumentOrder));
    return () => {
      change(stack.filter(other => other !== id));
      if (stack.length === 0) {
        const element = origin;
        origin = null;
        if (element !== null && element.isConnected) {
          element.focus();
        }
      }
    };
  }, [id]);
  return useSyncExternalStore(
    subscribe,
    () => stack[stack.length - 1] === id,
  );
};

export default useIsTopDialog;
