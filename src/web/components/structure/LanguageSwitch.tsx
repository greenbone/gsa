/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {ActionIcon, Menu} from '@mantine/core';
import useLanguage from 'web/hooks/useLanguage';
import useTranslation from 'web/hooks/useTranslation';

interface LangDef {
  code: string;
  // BCP 47 tag of the label: each name is written in its own language
  htmlLang: string;
  label: string;
  Flag: React.FC;
}

const flagStyle: React.CSSProperties = {
  width: 22,
  height: 15,
  borderRadius: 2,
  display: 'block',
  boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.15)',
};

// The flags are decorative: the language is named by the text next to them (or
// by the label of the button), so assistive technology skips the drawing.
const flagProps = {
  'aria-hidden': true,
  focusable: 'false',
  style: flagStyle,
  viewBox: '0 0 28 20',
} as const;

const FlagBR: React.FC = () => (
  <svg {...flagProps}>
    <rect fill="#009b3a" height="20" width="28" />
    <polygon fill="#fedf00" points="14,2.5 25.5,10 14,17.5 2.5,10" />
    <circle cx="14" cy="10" fill="#002776" r="4.2" />
  </svg>
);

const FlagES: React.FC = () => (
  <svg {...flagProps}>
    <rect fill="#aa151b" height="20" width="28" />
    <rect fill="#f1bf00" height="10" width="28" y="5" />
  </svg>
);

const FlagUS: React.FC = () => (
  <svg {...flagProps}>
    <rect fill="#b22234" height="20" width="28" />
    <rect fill="#fff" height="1.54" width="28" y="1.54" />
    <rect fill="#fff" height="1.54" width="28" y="4.62" />
    <rect fill="#fff" height="1.54" width="28" y="7.69" />
    <rect fill="#fff" height="1.54" width="28" y="10.77" />
    <rect fill="#fff" height="1.54" width="28" y="13.85" />
    <rect fill="#fff" height="1.54" width="28" y="16.92" />
    <rect fill="#3c3b6e" height="10.77" width="11.2" />
    <g fill="#fff">
      <circle cx="2" cy="2" r="0.5" />
      <circle cx="4.3" cy="2" r="0.5" />
      <circle cx="6.6" cy="2" r="0.5" />
      <circle cx="8.9" cy="2" r="0.5" />
      <circle cx="3.15" cy="3.7" r="0.5" />
      <circle cx="5.45" cy="3.7" r="0.5" />
      <circle cx="7.75" cy="3.7" r="0.5" />
      <circle cx="2" cy="5.4" r="0.5" />
      <circle cx="4.3" cy="5.4" r="0.5" />
      <circle cx="6.6" cy="5.4" r="0.5" />
      <circle cx="8.9" cy="5.4" r="0.5" />
      <circle cx="3.15" cy="7.1" r="0.5" />
      <circle cx="5.45" cy="7.1" r="0.5" />
      <circle cx="7.75" cy="7.1" r="0.5" />
      <circle cx="2" cy="8.8" r="0.5" />
      <circle cx="4.3" cy="8.8" r="0.5" />
      <circle cx="6.6" cy="8.8" r="0.5" />
      <circle cx="8.9" cy="8.8" r="0.5" />
    </g>
  </svg>
);

const LANGS: LangDef[] = [
  {code: 'pt_BR', htmlLang: 'pt-BR', label: 'Português (Brasil)', Flag: FlagBR},
  {code: 'es', htmlLang: 'es', label: 'Español', Flag: FlagES},
  {code: 'en', htmlLang: 'en', label: 'English', Flag: FlagUS},
];

const LanguageSwitch: React.FC = () => {
  const [language, setLanguage] = useLanguage();
  const [_] = useTranslation();

  const current = LANGS.find(l => l.code === language) ?? LANGS[0];
  const CurrentFlag = current.Flag;

  // Choosing the language that is shown is a choice too when it was only detected;
  // setLanguage (the provider) tells that and does nothing when it already is the
  // choice of the user.
  const handleSelect = async (code: string): Promise<void> => {
    await setLanguage(code);
  };

  return (
    <Menu position="bottom-end" shadow="md" width={210}>
      <Menu.Target>
        <ActionIcon
          aria-label={_('Select language')}
          color="neutral.0"
          title={_('Select language')}
          variant="transparent"
        >
          <CurrentFlag />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{_('Language')}</Menu.Label>
        {LANGS.map(({code, htmlLang, label, Flag}) => (
          <Menu.Item
            key={code}
            aria-current={code === language ? 'true' : undefined}
            onClick={() => handleSelect(code)}
          >
            <div style={{alignItems: 'center', display: 'flex', gap: 10}}>
              <Flag />
              <span
                lang={htmlLang}
                style={{fontWeight: code === language ? 700 : 400}}
              >
                {label}
              </span>
            </div>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
};

export default LanguageSwitch;
