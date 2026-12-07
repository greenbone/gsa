/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {rendererWith, fireEvent, screen, wait} from 'web/testing';
import LanguageProvider from 'web/components/provider/LanguageProvider';
import LanguageSwitch from 'web/components/structure/LanguageSwitch';

// Suricatoos: the switch of the fork is a menu with the three languages of the
// UI (pt_BR, es and en), not the single button that toggled English and German.
// jsdom has no layout, so Mantine keeps the dropdown display:none: the items are
// queried with { hidden: true }.
const hidden = {hidden: true};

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

    const spanish = await screen.findByRole('menuitem', {
      name: 'Español',
      ...hidden,
    });
    fireEvent.click(spanish);

    expect(mockSetLanguage).toHaveBeenCalledWith('es');
  });

  // Suricatoos: choosing the language that is shown is still a choice when it was only
  // detected (the browser's), so the switch hands it to setLanguage too; whether it
  // is saved (detected) or does nothing (already the choice of the user) is for the
  // provider to say (suricatoosLocale.test.ts).
  test('should hand the language that is already the current one to setLanguage, which tells if it is a choice', async () => {
    const mockSetLanguage = testing.fn().mockResolvedValue(undefined);

    const {render} = rendererWith({
      language: {
        language: 'en',
        setLanguage: mockSetLanguage,
      },
    });

    render(<LanguageSwitch />);

    fireEvent.click(screen.getByRole('button', {name: 'Select language'}));
    fireEvent.click(
      await screen.findByRole('menuitem', {name: 'English', ...hidden}),
    );

    expect(mockSetLanguage).toHaveBeenCalledTimes(1);
    expect(mockSetLanguage).toHaveBeenCalledWith('en');
  });

  test('should show English option when current language is Spanish', async () => {
    const mockSetLanguage = testing.fn().mockResolvedValue(undefined);

    const {render} = rendererWith({
      language: {
        language: 'es',
        setLanguage: mockSetLanguage,
      },
    });

    render(<LanguageSwitch />);

    fireEvent.click(screen.getByRole('button', {name: 'Select language'}));

    const english = await screen.findByRole('menuitem', {
      name: 'English',
      ...hidden,
    });
    expect(english).toBeInTheDocument();
    expect(english).not.toHaveAttribute('aria-current');
    // the current language is told, the other ones are not
    expect(
      screen.getByRole('menuitem', {name: 'Español', ...hidden}),
    ).toHaveAttribute('aria-current', 'true');

    fireEvent.click(english);
    expect(mockSetLanguage).toHaveBeenCalledWith('en');
  });

  // The switch inside the real provider, choosing the language that is shown (the
  // unit tests of the provider are in suricatoosLocale.test.ts).
  describe('choosing the language that is shown, inside the real provider', () => {
    const SETTING = '6765549a-934e-11e3-b358-406186ea4fc5';

    // the session has the locale when the language is the choice of the user
    const renderSwitch = (sessionLocale: string | undefined) => {
      const saveSetting = testing.fn().mockResolvedValue(undefined);
      const setLocale = testing.fn();
      const {render} = rendererWith({
        gmp: {user: {saveSetting}, session: {locale: sessionLocale, setLocale}},
      });
      render(
        <LanguageProvider>
          <LanguageSwitch />
        </LanguageProvider>,
      );
      return {saveSetting, setLocale};
    };

    const chooseEnglish = async () => {
      fireEvent.click(screen.getByRole('button', {name: 'Select language'}));
      fireEvent.click(
        await screen.findByRole('menuitem', {name: 'English', ...hidden}),
      );
      await wait();
    };

    test('saves it as the choice of the user when it was only detected', async () => {
      // English is what the setup of the tests detects: it is shown, not in the session
      const {saveSetting, setLocale} = renderSwitch(undefined);

      await chooseEnglish();

      expect(setLocale).toHaveBeenCalledWith('en');
      expect(saveSetting).toHaveBeenCalledWith(SETTING, 'en');
    });

    test('does nothing when it already is the choice of the user', async () => {
      const {saveSetting, setLocale} = renderSwitch('en');

      await chooseEnglish();

      expect(setLocale).not.toHaveBeenCalled();
      expect(saveSetting).not.toHaveBeenCalled();
    });
  });
});
