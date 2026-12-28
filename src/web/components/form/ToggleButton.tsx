/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import styled from 'styled-components';
import {isDefined} from 'gmp/utils/identity';
import Theme from 'web/utils/theme';

interface StyledProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  'onToggle'
> {
  checked?: boolean;
  disabled?: boolean;
  width?: string;
}

interface ToggleButtonProps extends StyledProps {
  name?: string;
  checked?: boolean;
  disabled?: boolean;
  onToggle?: (checked: boolean, name?: string) => void;
}

const Styled = styled.div<StyledProps>`
  border-radius: 2px;
  padding: 5px;
  user-select: none;
  ${props => {
    const {checked = false, disabled = false, width = '32px'} = props;

    let color;
    let backgroundColor;
    if (disabled) {
      backgroundColor = Theme.surfaceHover;
      color = Theme.textMuted;
    } else if (checked) {
      backgroundColor = Theme.successSurface;
      color = Theme.accent;
    } else {
      backgroundColor = Theme.surfaceHover;
      color = Theme.textSubtle;
    }
    return {
      backgroundColor,
      color,
      cursor: disabled ? 'default' : 'pointer',
      width,
    };
  }}
`;

const ToggleButton = ({
  name,
  checked = false,
  disabled,
  onToggle,
  ...props
}: ToggleButtonProps) => (
  <Styled
    data-testid="toggle-button"
    {...props}
    checked={checked}
    disabled={disabled}
    onClick={
      !disabled && isDefined(onToggle)
        ? () => onToggle(!checked, name)
        : undefined
    }
  />
);

export default ToggleButton;
