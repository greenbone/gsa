/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback} from 'react';
import {
  MultiSelect as MantineMultiSelect,
  TextInput,
  Loader,
  type MultiSelectProps as MantineMultiSelectProps,
  type MantineSize,
} from '@mantine/core';
import styled from 'styled-components';
import {isDefined} from 'gmp/utils/identity';
import tagStyles from 'web/components/form/tag-styles';
import {type SelectItem} from 'web/components/form/Select';
import useTranslation from 'web/hooks/useTranslation';

type Size = MantineSize | undefined;

interface StyledMultiSelectProps extends MantineMultiSelectProps {
  $errorContent?: string;
  size?: Size;
}

interface MultiSelectProps extends Omit<StyledMultiSelectProps, 'title'> {
  disabled?: boolean;
  dropdownPosition?: 'top' | 'bottom';
  errorContent?: string;
  grow?: number | string;
  isLoading?: boolean;
  items?: SelectItem[];
  label?: string;
  name?: string;
  placeholder?: string;
  searchable?: boolean;
  toolTipTitle?: string;
  value?: string[];
  onChange?: (value: string[], name?: string) => void;
}

const getSize = (size: Size) => (size === 'lg' ? '40px' : '32px');

const getFontSize = (size: Size) =>
  size === 'lg' ? 'var(--mantine-font-size-lg)' : 'var(--mantine-font-size-md)';

const getBorderColor = (errorContent: string | undefined) =>
  isDefined(errorContent)
    ? 'var(--input-error-border-color)'
    : 'var(--input-border-color)';

const getColor = (errorContent: string | undefined) =>
  isDefined(errorContent) ? 'var(--mantine-color-red-5)' : 'var(--input-color)';

const StyledMultiSelect = styled(MantineMultiSelect)<StyledMultiSelectProps>`
  .mantine-InputWrapper-label {
    font-weight: 500;
    font-size: var(--mantine-font-size-md);
    color: var(--label-color);
  }
  .mantine-MultiSelect-input,
  .mantine-MultiSelect-item {
    min-height: ${({size}) => getSize(size)};
    font-size: ${({size}) => getFontSize(size)};
    border-color: ${({$errorContent}) => getBorderColor($errorContent)};
    color: ${({$errorContent}) => getColor($errorContent)};
  }
  .mantine-MultiSelect-item:hover {
    background-color: var(--select-selected-background-color-hover);
  }
`;

const MultiSelect = ({
  disabled,
  dropdownPosition,
  errorContent,
  grow,
  items = [],
  isLoading,
  label,
  name,
  placeholder,
  searchable = true,
  toolTipTitle,
  value,
  size = 'md',
  onChange,
  ...props
}: MultiSelectProps) => {
  const [_] = useTranslation();
  const handleChange = useCallback(
    (newValue: string[]) => {
      if (isDefined(onChange)) {
        onChange(newValue, name);
      }
    },
    [name, onChange],
  );

  if (isLoading) {
    return (
      <TextInput
        data-testid="text-input"
        label={label}
        name={name}
        placeholder={_('Loading...')}
        readOnly={true}
        rightSection={<Loader size="xs" />}
        styles={{
          label: {
            fontWeight: 500,
            fontSize: 'var(--mantine-font-size-md)',
            color: 'var(--label-color)',
          },
          root: {flexGrow: grow},
        }}
        title={toolTipTitle}
      />
    );
  }
  return (
    <StyledMultiSelect
      data-testid="multi-select"
      {...props}
      $errorContent={errorContent}
      comboboxProps={{position: dropdownPosition}}
      data={items}
      disabled={disabled || !items?.length}
      error={isDefined(errorContent) && `${errorContent}`}
      label={label}
      name={name}
      placeholder={placeholder}
      searchable={searchable}
      size={size}
      styles={{
        root: {flexGrow: grow},
        pill: {
          backgroundColor: tagStyles.green.bg,
          color: tagStyles.green.color,
        },
      }}
      title={toolTipTitle}
      value={value}
      onChange={handleChange}
    />
  );
};

export default MultiSelect;
