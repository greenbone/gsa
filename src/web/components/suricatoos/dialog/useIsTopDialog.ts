/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useId, useLayoutEffect, useSyncExternalStore} from 'react';

// The stack: the identifiers of the mounted dialogs, in the order they mounted;
// the last one is the dialog on top. The order is the one of mounting, and a
// dialog drawn inside another mounts one cycle after it only because the Portal
// of Mantine draws its children after it mounts. Without that, React would run
// the effect of the inner dialog before the one of the outer, and the stack would
// come out inverted (§6.2 of the design).
let stack: string[] = [];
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
 * one.
 */
const useIsTopDialog = (): boolean => {
  const id = useId();
  useLayoutEffect(() => {
    change([...stack, id]);
    return () => {
      change(stack.filter(other => other !== id));
    };
  }, [id]);
  return useSyncExternalStore(subscribe, () => stack[stack.length - 1] === id);
};

export default useIsTopDialog;
