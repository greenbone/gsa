/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import styled from 'styled-components';
import {isDefined} from 'gmp/utils/identity';
import {XIcon} from 'web/components/icon';
import Layout, {type LayoutProps} from 'web/components/layout/Layout';
import Theme from 'web/utils/theme';

interface PanelProps extends LayoutProps {
  $isWarning?: boolean;
  $noMargin?: boolean;
}

export interface InfoPanelProps extends Omit<LayoutProps, 'children'> {
  children?: React.ReactNode;
  footer?: React.ReactNode;
  heading?: React.ReactNode;
  isWarning?: boolean;
  noMargin?: boolean;
  onCloseClick?: () => void;
}

const Panel = styled(Layout)<PanelProps>`
  background-color: ${Theme.surface};
  border: 1px solid
    ${props => (props.$isWarning ? Theme.errorText : Theme.infoDivider)};
  margin-top: ${props => (props.$noMargin ? '0px' : '5px')};
`;

const Heading = styled.div<{$isWarning?: boolean}>`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  min-height: 35px;
  background-color: ${props =>
    props.$isWarning ? Theme.errorHoverSurface : Theme.infoSurface};
  border-color: ${Theme.infoBorder};
`;

const Footer = styled.div`
  display: flex;
  padding: 10px 15px;
  border-bottom: 1px solid ${Theme.infoDivider};
  min-height: 35px;
  background-color: ${Theme.infoSurface};
`;

const Body = styled.div`
  display: flex;
  padding: 15px;
  flex-grow: 1;
`;

const InfoPanel = ({
  heading,
  footer,
  isWarning = false,
  children,
  onCloseClick,
  noMargin,
  ...props
}: InfoPanelProps) => {
  return (
    // Suricatoos: the marks are the contract with the theme, which paints the
    // panel, its bands and the X in the dark scheme (§6.1 and §6.2 of the
    // design); the mark of the panel goes after the props of the caller, which
    // do not take it away
    <Panel
      $isWarning={isWarning}
      $noMargin={noMargin}
      align={['start', 'stretch']}
      flex="column"
      {...props}
      data-sur-painel-info={isWarning ? 'aviso' : ''}
    >
      {heading && (
        <Heading
          $isWarning={isWarning}
          data-sur-painel-info-cabecalho=""
          data-testid="infopanel-heading"
        >
          {heading}
          {isDefined(onCloseClick) && (
            <XIcon
              color={Theme.textSubtle}
              data-testid="panel-close-button"
              size="medium"
              variant="filled"
              onClick={onCloseClick}
            />
          )}
        </Heading>
      )}
      {children && <Body>{children}</Body>}
      {footer && <Footer data-sur-painel-info-rodape="">{footer}</Footer>}
    </Panel>
  );
};

export default InfoPanel;
