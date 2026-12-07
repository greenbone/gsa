/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useRef, useState} from 'react';
import {Box, Button, Group, Stack} from '@mantine/core';
import {notifications} from '@mantine/notifications';
import {showSuccessNotification} from '@greenbone/ui-lib';
import Select from 'web/components/form/Select';
import ThemeEditorDialog from 'web/components/structure/ThemeEditorDialog';
import useTranslation from 'web/hooks/useTranslation';
import EditableSettingRow from 'web/pages/user-settings/EditableSettingRow';
import {findTheme, importTheme} from 'web/themes/storage';
import {useThemeState} from 'web/themes/ThemeStateContext';
import Theme from 'web/utils/theme';

interface ColorThemeSettingRowProps {
  disableEditIcon?: boolean;
}

const ColorThemeSettingRow = ({
  disableEditIcon = false,
}: ColorThemeSettingRowProps) => {
  const [_] = useTranslation();
  const {state, activeTheme, builtIns, selectTheme, saveCustom} =
    useThemeState();
  const [editMode, setEditMode] = useState(false);
  const [pending, setPending] = useState(state.activeId);
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const themes = [...builtIns, ...state.custom];
  const pendingTheme = findTheme(state, pending);

  if (!pendingTheme && pending !== state.activeId) {
    setPending(state.activeId);
  }

  return (
    <EditableSettingRow
      disableEditIcon={disableEditIcon}
      editComponent={
        <Stack gap="xs">
          <Select
            items={themes.map(({id, name}) => ({value: id, label: name}))}
            name="colorTheme"
            value={pending}
            onChange={setPending}
          />
          <Group>
            <Button size="xs" variant="default" onClick={() => setEditing(true)}>
              {_('Customize...')}
            </Button>
            <Button
              size="xs"
              variant="default"
              onClick={() => input.current?.click()}
            >
              {_('Import...')}
            </Button>
          </Group>
          <input
            ref={input}
            hidden
            accept="application/json,.json"
            type="file"
            onChange={async event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (!file) return;
              try {
                const custom = importTheme(await file.text());
                saveCustom(custom);
                setPending(custom.id);
              } catch {
                notifications.show({
                  color: 'red',
                  message: _('This is not a valid theme file.'),
                });
              }
            }}
          />
          {editing && pendingTheme && (
            <ThemeEditorDialog
              opened
              base={pendingTheme}
              isCustom={state.custom.some(item => item.id === pending)}
              onClose={() => setEditing(false)}
              onSaved={id => {
                setPending(id);
                setEditMode(false);
                showSuccessNotification('', _('Your changes have been saved.'));
              }}
            />
          )}
        </Stack>
      }
      infoMessage={_('Saved in this browser only.')}
      isEditMode={editMode}
      label={_('Color Theme')}
      viewComponent={
        activeTheme && (
          <Group gap="xs" wrap="nowrap">
            <Group aria-hidden="true" gap={2} wrap="nowrap">
              {[
                activeTheme.palette.background,
                activeTheme.palette.surface,
                activeTheme.palette.accent,
                activeTheme.palette.critical,
                activeTheme.palette.high,
              ].map((color, i) => (
                <Box
                  key={i}
                  h={14}
                  style={{
                    flexShrink: 0,
                    background: color,
                    border: `1px solid ${Theme.inputBorderGray}`,
                  }}
                  w={14}
                />
              ))}
            </Group>
            <span>{activeTheme.name}</span>
          </Group>
        )
      }
      onCancel={() => {
        setPending(state.activeId);
        setEditMode(false);
      }}
      onEdit={() => {
        setPending(state.activeId);
        setEditMode(true);
      }}
      onSave={async (): Promise<void> => {
        selectTheme(pending);
        setEditMode(false);
        showSuccessNotification('', _('Your changes have been saved.'));
      }}
    />
  );
};

export default ColorThemeSettingRow;
