/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useQuery} from '@tanstack/react-query';
import {DEFAULT_LANGUAGE} from 'gmp/locale/lang';
import useGmp from 'web/hooks/useGmp';
import useLanguage from 'web/hooks/useLanguage';
import useSession from 'web/hooks/useSessionToken';
import {type InstallInstructionsData} from 'web/pages/agent-remote-installer/types';

type UseGetInstallInstructionsParams = {
  scannerId?: string;
  enabled?: boolean;
};

const useGetInstallInstructions = ({
  scannerId,
  enabled = true,
}: UseGetInstallInstructionsParams = {}) => {
  const gmp = useGmp();
  const token = useSession();
  const [language] = useLanguage();
  const [languageCode] = language.split(/[-_]/);
  // The installer endpoint supports English and German instructions.
  const instructionsLanguage = languageCode === 'de' ? 'de' : DEFAULT_LANGUAGE;
  const originUrl = globalThis.location.origin;

  return useQuery<InstallInstructionsData>({
    queryKey: ['install-instructions', token, scannerId, instructionsLanguage],
    queryFn: async () => {
      const response = await gmp.agentinstallersinstructions.getInstructions({
        lang: instructionsLanguage,
        scannerId,
        originUrl,
      });
      return response.data;
    },
    enabled: enabled && Boolean(token),
  });
};

export default useGetInstallInstructions;
