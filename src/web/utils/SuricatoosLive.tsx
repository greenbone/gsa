/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  Children,
  forwardRef,
  type ReactNode,
  useCallback,
  useState,
} from 'react';

interface LiveRegionProps {
  children?: ReactNode;
  role: 'status' | 'alert';
  // -1 lets the page move the keyboard focus to the region (with a ref), which
  // reads the message with the focus. The region stays out of the Tab order.
  tabIndex?: -1;
}

/**
 * A live region that is on the page before its text.
 *
 * Assistive technology announces what is put INTO a live region that already
 * exists; a region that shows up with its text inside is announced unevenly.
 * So the region is always rendered, empty, and the text goes in later, also on
 * the first render of a page (it is put in right after the region mounts).
 * The role of a node never changes: a message that is a status and one that is
 * an alert go to two regions, not to one region that swaps its role.
 *
 * Empty, the region takes no room (position: absolute): the pages put it in
 * flex layouts with a gap, which an empty child would otherwise widen.
 */
const LiveRegion = forwardRef<HTMLDivElement, LiveRegionProps>(
  function LiveRegion({children, role, tabIndex}, ref) {
    const [mounted, setMounted] = useState(false);
    const setNode = useCallback(
      (node: HTMLDivElement | null) => {
        if (node) {
          setMounted(true);
        }
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref],
    );

    const content = mounted ? children : null;
    const empty = Children.toArray(content).every(child => child === '');

    return (
      <div
        ref={setNode}
        role={role}
        style={{position: empty ? 'absolute' : 'static'}}
        tabIndex={tabIndex}
      >
        {content}
      </div>
    );
  },
);

export default LiveRegion;
