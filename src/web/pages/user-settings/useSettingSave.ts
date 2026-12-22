/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback, useState} from 'react';
import {showSuccessNotification} from '@greenbone/ui-lib';
import {useDispatch} from 'react-redux';
import {transformSettingName} from 'gmp/commands/user';
import logger from 'gmp/log';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import {
  loadUserSettingDefault,
  loadUserSettingDefaults,
  loadingActions,
} from 'web/store/usersettings/defaults/actions';

const log = logger.getLogger('web.pages.usersettings.save');

/**
 * Custom hook for managing user settings
 * Provides functions for saving settings and managing error messages
 */
const useSettingSave = () => {
  const gmp = useGmp();
  const dispatch = useDispatch();
  const [_] = useTranslation();

  const [errorMessages, setErrorMessages] = useState<Record<string, string>>(
    {},
  );

  const loadSettings = useCallback(() => {
    // @ts-expect-error
    dispatch(loadUserSettingDefaults(gmp)());
  }, [dispatch, gmp]);

  const loadSingleSetting = useCallback(
    (settingId: string, silent = false) => {
      // @ts-expect-error
      dispatch(loadUserSettingDefault(gmp)(settingId, silent));
    },
    [dispatch, gmp],
  );

  /**
   * Save a setting to the user's profile
   *
   * @param settingId - The ID of the setting to save
   * @param settingName - The name of the setting (for error reporting)
   * @param value - The value to save
   * @param setEditMode - Function to set the edit mode state (typically to false after saving)
   * @param isCurrent - If supplied, publish only confirmed writes for the active operation.
   * @returns Whether the save succeeded
   */
  const saveSetting = useCallback(
    async (
      settingId: string | undefined,
      settingName: string,
      value: string | number,
      setEditMode: (value: boolean) => void,
      customSaveFn?: (
        value: string | number,
        ...args: unknown[]
      ) => Promise<unknown>,
      isCurrent?: () => boolean,
    ): Promise<boolean> => {
      try {
        if (!settingId || isCurrent?.() === false) return false;

        const update = loadingActions.optimisticUpdate(
          settingId,
          transformSettingName(settingName),
          String(value),
        );
        if (!isCurrent) dispatch(update);

        if (customSaveFn) {
          await customSaveFn(value);
        } else {
          await gmp.user.saveSetting(settingId, String(value));
        }

        if (isCurrent) {
          if (!isCurrent()) return false;
          dispatch(update);
        }

        setEditMode(false);

        setErrorMessages(prev => ({
          ...prev,
          [settingName]: '',
        }));
        showSuccessNotification('', _('Your changes have been saved.'));
        return true;
      } catch (error) {
        if (isCurrent?.() === false) return false;
        const message =
          // @ts-expect-error
          error.message ??
          _('An error occurred while saving the setting, please try again.');
        setErrorMessages(prev => ({
          ...prev,
          [settingName]: message,
        }));

        if (settingId && !isCurrent) {
          loadSingleSetting(settingId, true);
        }

        setEditMode(true);

        log.error('Saving user settings failed', error);
        return false;
      }
    },
    [_, dispatch, gmp.user, loadSingleSetting],
  );

  /**
   * Get error message for a specific setting
   *
   * @param settingName - The name of the setting to get error for
   */
  const getErrorMessage = useCallback(
    (settingName: string) => {
      return errorMessages[settingName] || '';
    },
    [errorMessages],
  );

  /**
   * Clear all error messages
   */
  const clearAllErrorMessages = useCallback(() => {
    setErrorMessages({});
  }, []);

  /**
   * Clear error message for a specific setting
   *
   * @param settingName - The name of the setting to clear errors for
   */
  const clearErrorMessage = useCallback((settingName: string) => {
    setErrorMessages(prev => ({
      ...prev,
      [settingName]: '',
    }));
  }, []);

  /**
   * Set a custom error message for a specific setting
   *
   * @param settingName - The name of the setting to set error for
   * @param message - The error message to display
   */
  const setErrorMessage = useCallback(
    (settingName: string, message: string) => {
      setErrorMessages(prev => ({
        ...prev,
        [settingName]: message,
      }));
    },
    [],
  );

  return {
    errorMessages,
    getErrorMessage,
    saveSetting,
    loadSettings,
    loadSingleSetting,
    clearErrorMessage,
    clearAllErrorMessages,
    setErrorMessage,
  };
};

export default useSettingSave;
