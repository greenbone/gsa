/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useEffect, useState} from 'react';
import {
  Alert,
  Button,
  ColorInput,
  Group,
  Modal,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import {_l} from 'gmp/locale/lang';
import useTranslation from 'web/hooks/useTranslation';
import {checkPalette} from 'web/themes/check';
import {isHexColor, normalizeHex} from 'web/themes/color';
import {type BuiltInTheme} from 'web/themes/palettes';
import {exportTheme, newCustomId} from 'web/themes/storage';
import {useThemeState} from 'web/themes/ThemeStateContext';
import {PALETTE_FIELDS, type ThemeScheme} from 'web/themes/types';

interface ThemeEditorDialogProps {
  opened: boolean;
  onClose: () => void;
  onSaved?: (id: string) => void;
  base: BuiltInTheme;
  isCustom: boolean;
}

const GROUPS = [
  {label: _l('Surfaces'), start: 0, end: 4},
  {label: _l('Text'), start: 4, end: 7},
  {label: _l('Accent'), start: 7, end: 14},
  {label: _l('Status'), start: 14, end: 19},
  {label: _l('Severity'), start: 19, end: 24},
];

const ThemeEditorDialog = ({
  opened,
  onClose,
  onSaved,
  base,
  isCustom,
}: ThemeEditorDialogProps) => {
  const [_] = useTranslation();
  const {previewTheme, saveCustom, selectTheme, deleteCustom} = useThemeState();
  const [name, setName] = useState(
    isCustom ? base.name : _('{{name}} (custom)', {name: base.name}),
  );
  const [scheme, setScheme] = useState<ThemeScheme>(base.scheme);
  const [palette, setPalette] = useState({...base.palette});
  const colorsValid = PALETTE_FIELDS.every(({key}) => isHexColor(palette[key]));
  const valid = name.length > 0 && name.length <= 64 && colorsValid;
  const warnings = colorsValid ? checkPalette(palette, scheme) : [];

  useEffect(() => {
    if (opened && valid)
      previewTheme({id: base.id, name, scheme, legacy: false, palette});
  }, [opened, valid, base.id, name, scheme, palette, previewTheme]);

  const close = () => {
    previewTheme(undefined);
    onClose();
  };

  return (
    <Modal
      opened={opened}
      size="lg"
      title={_('Customize theme')}
      onClose={close}
    >
      <Stack>
        <TextInput
          required
          label={_('Name')}
          maxLength={64}
          value={name}
          onChange={event => setName(event.currentTarget.value)}
        />
        <SegmentedControl
          data={[
            {label: _('Light'), value: 'light'},
            {label: _('Dark'), value: 'dark'},
          ]}
          value={scheme}
          onChange={value => setScheme(value as ThemeScheme)}
        />
        {GROUPS.map(group => (
          <Stack key={group.start} gap="xs">
            <Text fw={600}>{group.label.toString()}</Text>
            <SimpleGrid cols={2}>
              {PALETTE_FIELDS.slice(group.start, group.end).map(field => (
                <ColorInput
                  key={field.key}
                  format="hex"
                  label={field.label.toString()}
                  value={palette[field.key]}
                  withEyeDropper={false}
                  onChange={value =>
                    setPalette(previous => ({
                      ...previous,
                      [field.key]: isHexColor(value)
                        ? normalizeHex(value)
                        : value,
                    }))
                  }
                />
              ))}
            </SimpleGrid>
          </Stack>
        ))}
        {warnings.length > 0 && (
          <Alert color="yellow" title={_('Readability warnings')}>
            <ul>
              {warnings.map(warning => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            {_('Cancel')}
          </Button>
          <Button
            variant="default"
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([exportTheme({id: base.id, name, scheme, palette})], {
                  type: 'application/json',
                }),
              );
              const link = document.createElement('a');
              link.href = url;
              link.download = `${name}.gsa-theme.json`;
              link.click();
              URL.revokeObjectURL(url);
            }}
          >
            {_('Export')}
          </Button>
          {isCustom && (
            <Button
              color="red"
              onClick={() => {
                deleteCustom(base.id);
                close();
              }}
            >
              {_('Delete')}
            </Button>
          )}
          <Button
            disabled={!valid}
            onClick={() => {
              const id = isCustom ? base.id : newCustomId();
              saveCustom({id, name, scheme, palette});
              selectTheme(id);
              onSaved?.(id);
              close();
            }}
          >
            {_('Save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};

export default ThemeEditorDialog;
