/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback, useId, useLayoutEffect} from 'react';
import {ScrollArea} from '@mantine/core';
import {Modal} from '@greenbone/ui-lib';
import styled from 'styled-components';
import {isDefined, isFunction} from 'gmp/utils/identity';
import useIsTopDialog from 'web/components/suricatoos/dialog/useIsTopDialog';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';
import useTranslation from 'web/hooks/useTranslation';

interface StyledModalProps {
  height: string;
  width: string;
}

interface DialogRenderProps {
  close: () => void;
}

interface DialogProps {
  children?: React.ReactNode | ((props: DialogRenderProps) => React.ReactNode);
  title?: string;
  footer?: React.ReactNode;
  onClose?: () => void;
  height?: string;
  width?: string;
  testId?: string;
}

const MODAL_Z_INDEX = 201;
const MODAL_HEIGHT = '250px';
// Suricatoos: the default width is the xl size of Mantine, and the dialog is
// fixed: no handle to drag it and no resize (§6.2 of the design)
const MODAL_WIDTH = 'var(--modal-size-xl)';

const StyledModal = styled(Modal)<StyledModalProps>`
  position: relative;
  z-index: ${MODAL_Z_INDEX};

  .mantine-Modal-content {
    display: flex;
    flex-direction: column;
    position: relative;
    max-height: 90vh;
    min-width: 500px;
    min-height: ${({height}) => height};
    width: ${({width}) => width};
  }

  .mantine-Modal-title {
    flex: 1;
  }
  .mantine-Modal-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .mantine-Modal-close {
    width: 2rem;
    height: 2rem;
  }
`;

const StyledScrollArea = styled(ScrollArea)`
  flex: 1;
  overflow-y: auto;
  padding-right: 18px;

  /* Suricatoos: the body takes the focus on opening, and it is not a control */
  &:focus {
    outline: none;
  }
`;

const Dialog = ({
  children,
  title,
  footer,
  onClose,
  height = MODAL_HEIGHT,
  width = MODAL_WIDTH,
  testId = 'dialog-test-id',
}: DialogProps) => {
  const [_] = useTranslation();
  // Suricatoos: the dialog on top, by the stack of the mounted dialogs: only it
  // closes on Esc and traps the focus (§6.2 of the design)
  const dialogId = useId();
  const isTopDialog = useIsTopDialog(dialogId);
  const handleClose = useCallback(() => {
    if (isDefined(onClose)) {
      onClose();
    }
  }, [onClose]);

  useLayoutEffect(() => {
    const applyStyles = () => {
      const modalRoots = document.querySelectorAll('.mantine-Modal-root');
      modalRoots.forEach((modalRoot, index) => {
        const overlay = modalRoot.querySelector<HTMLElement>(
          '.mantine-Modal-overlay',
        );
        if (overlay) {
          const isTopmostModal = index === modalRoots.length - 1;
          const color = isTopmostModal
            ? 'rgba(0, 0, 0, 0.6)'
            : 'transparent';
          if (overlay.style.backgroundColor !== color) {
            overlay.style.backgroundColor = color;
          }
        }
      });
    };

    applyStyles();

    const observer = new MutationObserver(() => {
      if (document.querySelector('.mantine-Modal-root')) {
        applyStyles();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    return () => observer.disconnect();
  }, []);

  return (
    // Suricatoos: fixed at the top (the offset of Mantine, 5% of the height),
    // so that a content that grows does not move it; the title is its text,
    // with no handle to drag it (§6.2 of the design)
    <StyledModal
      centered={false}
      // Suricatoos: the X is named for the screen reader, with no visible tip
      // (§6.2 of the design)
      closeButtonProps={{'aria-label': _('Close')}}
      // Suricatoos: only the dialog on top closes on Esc (§6.2 of the design)
      closeOnEscape={isTopDialog}
      data-suricatoos-dialog-id={dialogId}
      data-testid={testId}
      height={height}
      opened={true}
      size="auto"
      title={title}
      // Suricatoos: only the dialog on top traps the focus; when it closes, the
      // one below takes the focus back, in its body (§6.2 of the design)
      trapFocus={isTopDialog}
      width={width}
      onClose={handleClose}
    >
      {/* Suricatoos: a dialog opened from the toolbar of a list is not in it */}
      <SurToolbarContext.Provider value={false}>
        {/* Suricatoos: the focus trap of Mantine focuses the body on opening */}
        <StyledScrollArea data-autofocus tabIndex={-1}>
          {isFunction(children)
            ? children({
                close: handleClose,
              })
            : children}
        </StyledScrollArea>
        {footer}
      </SurToolbarContext.Provider>
    </StyledModal>
  );
};

export default Dialog;
