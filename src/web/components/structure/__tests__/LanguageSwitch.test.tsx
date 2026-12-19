/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {rendererWith, fireEvent, screen, waitFor} from 'web/testing';
import LanguageSwitch from 'web/components/structure/LanguageSwitch';

describe('LanguageSwitch', () => {
  test('should switch language and update settings', async () => {
    const mockSetLanguage = testing.fn().mockResolvedValue(undefined);

    const {render} = rendererWith({
      language: {
        language: 'en',
        setLanguage: mockSetLanguage,
      },
    });

    render(<LanguageSwitch />);

    const button = screen.getByRole('button', {name: 'Select language'});

    fireEvent.click(button);
    await waitFor(() => {
      expect(
        screen.getByRole('menuitem', {hidden: true, name: 'Deutsch'}),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole('menuitem', {hidden: true, name: 'Deutsch'}),
    );

    expect(mockSetLanguage).toHaveBeenCalledWith('de');
  });

  test('should disable the trigger while changing language', async () => {
    let resolveLanguageChange: () => void = () => undefined;
    const mockSetLanguage = testing.fn(
      () =>
        new Promise<void>(resolve => {
          resolveLanguageChange = resolve;
        }),
    );

    const {render} = rendererWith({
      language: {
        language: 'en',
        setLanguage: mockSetLanguage,
      },
    });

    render(<LanguageSwitch />);
    fireEvent.click(screen.getByRole('button', {name: 'Select language'}));
    const germanMenuItem = await screen.findByRole('menuitem', {
      hidden: true,
      name: 'Deutsch',
    });
    fireEvent.click(germanMenuItem);

    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: 'Select language'}),
      ).toBeDisabled();
    });

    resolveLanguageChange();
  });

  test('should show all language options in menu order', async () => {
    const mockSetLanguage = testing.fn().mockResolvedValue(undefined);
    const {render} = rendererWith({
      language: {
        language: 'de',
        setLanguage: mockSetLanguage,
      },
    });

    render(<LanguageSwitch />);
    fireEvent.click(screen.getByRole('button', {name: 'Select language'}));

    await waitFor(() => {
      const menuItems = screen.getAllByRole('menuitem', {hidden: true});

      expect(menuItems.map(item => item.textContent)).toEqual([
        'English',
        'Deutsch',
        'Italiano',
        'Svenska',
        '日本語',
        '简体中文',
        '繁體中文',
        'Español',
        'Português (Brasil)',
      ]);
    });

    fireEvent.click(
      screen.getByRole('menuitem', {hidden: true, name: 'Svenska'}),
    );

    expect(mockSetLanguage).toHaveBeenCalledWith('sv');
  });

  test('should give the trigger and menu flags distinct clip paths', async () => {
    const {render} = rendererWith({
      language: {
        language: 'it',
        setLanguage: testing.fn(),
      },
    });

    render(<LanguageSwitch />);
    fireEvent.click(screen.getByRole('button', {name: 'Select language'}));

    await waitFor(() => {
      const flags = screen.getAllByTestId('language-flag-it');
      expect(flags).toHaveLength(2);

      const ids = flags.map(flag => {
        const id = flag.querySelector('clipPath')?.id;
        expect(id).toBeTruthy();
        expect(flag.querySelector('g')).toHaveAttribute(
          'clip-path',
          `url(#${id})`,
        );
        return id;
      });

      expect(new Set(ids).size).toBe(2);
    });
  });

  test.each(['ja', 'zh_CN', 'zh_TW', 'it', 'sv', 'es', 'pt_BR'])(
    'should show the selected %s language flag',
    language => {
      const {render} = rendererWith({
        language: {
          language,
          setLanguage: testing.fn(),
        },
      });

      render(<LanguageSwitch />);

      expect(
        screen.getByTestId(`language-flag-${language}`),
      ).toBeInTheDocument();
    },
  );
});
