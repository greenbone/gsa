/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test, testing} from '@gsa/testing';
import {rendererWith, screen, waitFor} from 'web/testing';
import {createSession} from 'gmp/testing';
import useGetInstallInstructions from 'web/hooks/use-query/agent-install-instructions';
import {type InstallInstructionsData} from 'web/pages/agent-remote-installer/types';
import {TestingLanguageProvider} from 'web/testing/Components';

const instructions: InstallInstructionsData = {
  _version: '1.0',
  lang: 'de',
  title: 'Agent Installation',
  sections: [],
};

const InstructionsComponent = ({
  enabled,
  scannerId,
}: {
  enabled?: boolean;
  scannerId?: string;
}) => {
  const {data} = useGetInstallInstructions({enabled, scannerId});

  return <div data-testid="title">{data?.title}</div>;
};

const createGmp = ({token}: {token?: string} = {token: 'test-token'}) => ({
  session: createSession({token}),
  settings: {},
  agentinstallersinstructions: {
    getInstructions: testing.fn().mockResolvedValue({data: instructions}),
  },
});

describe('useGetInstallInstructions', () => {
  test('should fetch installation instructions', async () => {
    const gmp = createGmp();
    const {render} = rendererWith({
      gmp,
      language: 'de-DE',
      router: true,
    });

    render(<InstructionsComponent scannerId="scanner-1" />);

    await waitFor(() => {
      expect(screen.getByTestId('title')).toHaveTextContent(
        'Agent Installation',
      );
    });

    expect(
      gmp.agentinstallersinstructions.getInstructions,
    ).toHaveBeenCalledWith({
      lang: 'de',
      scannerId: 'scanner-1',
      originUrl: globalThis.location.origin,
    });
  });

  test.each(['en-GB', 'it', 'sv', 'ja', 'zh_CN', 'zh_TW'])(
    'should fetch English installation instructions for %s',
    async language => {
      const gmp = createGmp();
      const {render} = rendererWith({gmp, language});

      render(<InstructionsComponent scannerId="scanner-1" />);

      await screen.findByText('Agent Installation');
      expect(
        gmp.agentinstallersinstructions.getInstructions,
      ).toHaveBeenCalledWith({
        lang: 'en',
        scannerId: 'scanner-1',
        originUrl: globalThis.location.origin,
      });
    },
  );

  test('should switch from German to English instructions when the UI changes to Italian', async () => {
    const gmp = createGmp();
    const getInstructions = gmp.agentinstallersinstructions.getInstructions;
    getInstructions.mockResolvedValueOnce({
      data: {...instructions, title: 'Agenteninstallation'},
    });
    getInstructions.mockResolvedValueOnce({
      data: {...instructions, lang: 'en'},
    });
    const {render} = rendererWith({gmp});
    const withLanguage = (language: string) => (
      <TestingLanguageProvider language={{language}}>
        <InstructionsComponent scannerId="scanner-1" />
      </TestingLanguageProvider>
    );

    const {rerender} = render(withLanguage('de'));
    await screen.findByText('Agenteninstallation');

    rerender(withLanguage('it'));
    await screen.findByText('Agent Installation');

    const requestContext = {
      scannerId: 'scanner-1',
      originUrl: globalThis.location.origin,
    };
    expect(getInstructions).toHaveBeenNthCalledWith(1, {
      ...requestContext,
      lang: 'de',
    });
    expect(getInstructions).toHaveBeenNthCalledWith(2, {
      ...requestContext,
      lang: 'en',
    });
  });

  test('should not fetch when there is no session token', () => {
    const gmp = createGmp({token: undefined});
    const {render} = rendererWith({gmp, router: true});

    render(<InstructionsComponent />);

    expect(
      gmp.agentinstallersinstructions.getInstructions,
    ).not.toHaveBeenCalled();
  });

  test('should not fetch when disabled', () => {
    const gmp = createGmp();
    const {render} = rendererWith({gmp, router: true});

    render(<InstructionsComponent enabled={false} />);

    expect(
      gmp.agentinstallersinstructions.getInstructions,
    ).not.toHaveBeenCalled();
  });
});
