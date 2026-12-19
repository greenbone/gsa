/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {FlagEnIcon} from '@greenbone/ui-lib';
import {type LanguageCode} from 'gmp/locale/languages';
import {type LanguageFlagProps} from 'web/components/icon/flags/LanguageFlagFrame';

type LanguageFlagComponentProps = {
  language: LanguageCode;
};

const EnFlag = ({testId}: LanguageFlagProps) => (
  <FlagEnIcon data-testid={testId} />
);

const EsFlag = ({testId}: LanguageFlagProps) => (
  <svg aria-hidden="true" data-testid={testId} viewBox="0 0 28 20">
    <rect fill="#aa151b" height="20" width="28" />
    <rect fill="#f1bf00" height="10" width="28" y="5" />
  </svg>
);

const PtBrFlag = ({testId}: LanguageFlagProps) => (
  <svg aria-hidden="true" data-testid={testId} viewBox="0 0 28 20">
    <rect fill="#009b3a" height="20" width="28" />
    <polygon fill="#fedf00" points="14,2.5 25.5,10 14,17.5 2.5,10" />
    <circle cx="14" cy="10" fill="#002776" r="4.2" />
  </svg>
);

const flags = {
  en: EnFlag,
  es: EsFlag,
  pt_BR: PtBrFlag,
} satisfies Record<LanguageCode, React.ComponentType<LanguageFlagProps>>;

const LanguageFlag = ({language}: LanguageFlagComponentProps) => {
  const Flag = flags[language];
  return <Flag testId={`language-flag-${language}`} />;
};

export default LanguageFlag;
