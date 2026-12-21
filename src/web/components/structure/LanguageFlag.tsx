/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {FlagDeIcon, FlagEnIcon} from '@greenbone/ui-lib';
import {type LanguageCode} from 'gmp/locale/languages';
import ItalianFlag from 'web/components/icon/flags/ItalianFlag';
import JapaneseFlag from 'web/components/icon/flags/JapaneseFlag';
import {type LanguageFlagProps} from 'web/components/icon/flags/LanguageFlagFrame';
import SimplifiedChineseFlag from 'web/components/icon/flags/SimplifiedChineseFlag';
import SwedishFlag from 'web/components/icon/flags/SwedishFlag';
import TraditionalChineseFlag from 'web/components/icon/flags/TraditionalChineseFlag';

type LanguageFlagComponentProps = {
  language: LanguageCode;
};

const EnFlag = ({testId}: LanguageFlagProps) => (
  <FlagEnIcon aria-hidden="true" data-testid={testId} />
);

const DeFlag = ({testId}: LanguageFlagProps) => (
  <FlagDeIcon aria-hidden="true" data-testid={testId} />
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
  de: DeFlag,
  es: EsFlag,
  pt_BR: PtBrFlag,
  ja: JapaneseFlag,
  zh_CN: SimplifiedChineseFlag,
  zh_TW: TraditionalChineseFlag,
  it: ItalianFlag,
  sv: SwedishFlag,
} satisfies Record<LanguageCode, React.ComponentType<LanguageFlagProps>>;

const LanguageFlag = ({language}: LanguageFlagComponentProps) => {
  const Flag = flags[language];
  return <Flag testId={`language-flag-${language}`} />;
};

export default LanguageFlag;
