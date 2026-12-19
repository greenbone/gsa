/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import styled from 'styled-components';
import DialogCloseButton from 'web/components/dialog/DialogCloseButton';
import ErrorBoundary from 'web/components/error/ErrorBoundary';
import Loading from 'web/components/loading/Loading';
import useTranslation from 'web/hooks/useTranslation';
import Theme from 'web/utils/theme';

/**
 * Props for the DisplayContainer component.
 */
export interface DisplayContainerProps {
  children?: React.ReactNode;
  dragHandleRef?: (element: Element | null) => void;
  isLoading?: boolean;
  title?: React.ReactNode;
  onRemoveClick?: () => void;
}

export const DISPLAY_HEADER_HEIGHT = 20;
export const DISPLAY_BORDER_WIDTH = 2;

const HeaderContainer = styled.div`
  position: relative;
  border-radius: 16px 16px 0 0;
  box-shadow: none;
  overflow: hidden;
  z-index: ${Theme.Layers.higher};
  height: ${DISPLAY_HEADER_HEIGHT}px;
  display: flex;
  flex-shrink: 0;
  cursor: grab;
  &:active {
    cursor: grabbing;
  }
`;

const Header = styled.div`
  display: flex;
  flex-grow: 1;
  flex-shrink: 1;
  background-color: transparent;
  color: var(--sur-text, ${Theme.black});
  text-overflow: ellipsis;
  padding: 6px 16px;
  user-select: none;
  overflow: hidden;
`;

const HeaderContent = styled.div`
  display: flex;
  padding: 1px 0;
  flex-grow: 1;
  flex-shrink: 1;
  align-items: center;
  justify-content: space-between;
  overflow: hidden;
`;

const DisplayView = styled.div`
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  flex-shrink: 1;
  flex-basis: 0;
  background-color: var(--sur-surface, ${Theme.white});
  position: relative;
  isolation: isolate;
  border-radius: 16px;
  box-shadow:
    0 1px 2px rgba(15, 28, 50, 0.04),
    0 6px 18px rgba(15, 28, 50, 0.08),
    0 18px 42px rgba(15, 28, 50, 0.05);
  overflow: hidden;
`;

const DisplayContent = styled.div`
  display: flex;
  flex-grow: 1;
  flex-shrink: 1;
  overflow: hidden;
`;

const DisplayOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--sur-surface, ${Theme.white});
  z-index: ${Theme.Layers.aboveAll};
`;

const DisplayTitle = styled.div`
  display: block;
  flex-grow: 1;
  flex-shrink: 1;
  white-space: nowrap;
  word-break: keep-all;
  text-overflow: ellipsis;
  overflow: hidden;
  text-align: left;
  font-weight: 600;
  font-family: 'Space Grotesk', system-ui, sans-serif;
  color: var(--sur-text, #16212b);
  font-size: 13px;
  letter-spacing: -0.01em;
  padding-left: 4px;
`;

const DisplayContainer = ({
  children,
  dragHandleRef,
  isLoading,
  title,
  onRemoveClick,
}: DisplayContainerProps) => {
  const [_] = useTranslation();
  return (
    <DisplayView>
      <HeaderContainer ref={dragHandleRef}>
        <Header>
          <HeaderContent>
            <DisplayTitle>{title}</DisplayTitle>
            <DialogCloseButton
              size="small"
              title={_('Remove')}
              onClick={onRemoveClick}
            />
          </HeaderContent>
        </Header>
      </HeaderContainer>
      <DisplayContent>
        <ErrorBoundary message={_('An error occurred in this chart.')}>
          {children}
        </ErrorBoundary>
      </DisplayContent>
      {isLoading && (
        <DisplayOverlay>
          <Loading />
        </DisplayOverlay>
      )}
    </DisplayView>
  );
};

export default DisplayContainer;
