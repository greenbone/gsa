/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useState} from 'react';
import {Button as OpenSightButton} from '@greenbone/ui-lib';
import styled from 'styled-components';
import {isDefined} from 'gmp/utils/identity';
import ErrorMessage from 'web/components/error/ErrorMessage';
import Button from 'web/components/form/Button';
import Divider from 'web/components/layout/Divider';
import useTranslation from 'web/hooks/useTranslation';
import Theme from 'web/utils/theme';

interface ErrorPanelProps {
  details?: string;
  action?: {
    label: string;
    onClick: () => void;
    isLoading?: boolean;
  };
  error?: Error;
  info?: {
    componentStack: string;
  };
  message: string;
}

// Suricatoos: the box of the error details takes the surface of the theme, with
// the white of the upstream as the reserve; its text is the red of
// ErrorContainer.jsx, the --sur-danger-text (§6.2 of the design).
const ErrorDetails = styled.div`
  margin-top: 10px;
  border: 1px solid ${Theme.mediumLightRed};
  background-color: var(--sur-surface, ${Theme.white});
  padding: 5px;
  max-height: 200px;
  overflow-x: auto;
`;

const StyledPre = styled.pre`
  word-break: break-word;
`;

const ErrorPanel = ({
  action,
  details,
  error,
  message,
  info,
}: ErrorPanelProps) => {
  const [_] = useTranslation();
  const [showDetails, setShowDetails] = useState(false);

  const handleToggleDetails = () => {
    setShowDetails(show => !show);
  };
  return (
    <ErrorMessage
      details={details ?? _('Please try again.')}
      flex="column"
      message={message}
      role="alert"
    >
      {action && (
        <Button
          disabled={action.isLoading}
          isLoading={action.isLoading}
          size="sm"
          title={action.label}
          variant="default"
          onClick={action.onClick}
        />
      )}
      {isDefined(error) && (
        <OpenSightButton
          data-testid="errorpanel-toggle"
          size="sm"
          variant="danger"
          onClick={handleToggleDetails}
        >
          {showDetails ? _('Hide Error Details') : _('Show Error Details')}
        </OpenSightButton>
      )}
      {isDefined(error) && showDetails && (
        <ErrorDetails>
          <Divider flex="column">
            <h3 data-testid="errorpanel-heading">
              {error.name}: {error.message}
            </h3>
            {isDefined(info) && (
              <StyledPre data-testid="errorpanel-component-stack">
                {info.componentStack}
              </StyledPre>
            )}
            <StyledPre data-testid="errorpanel-error-stack">
              {error.stack}
            </StyledPre>
          </Divider>
        </ErrorDetails>
      )}
    </ErrorMessage>
  );
};

export default ErrorPanel;
