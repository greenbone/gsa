/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';
import CheckBox from 'web/components/form/Checkbox';
import FormGroup from 'web/components/form/FormGroup';
import useTranslation from 'web/hooks/useTranslation';
import Theme from 'web/utils/theme';

interface ComposerContentProps {
  audit: boolean;
  filterFieldTitle?: string;
  filterString: string;
  includeNotes: boolean;
  includeOverrides: boolean;
  onValueChange?: (value: boolean, name?: string) => void;
}

export const COMPOSER_CONTENT_DEFAULTS = {
  includeNotes: true,
  includeOverrides: true,
};

const FilterField = styled.div`
  display: block;
  min-height: 22px;
  color: ${Theme.textSubtle};
  border: 1px solid ${Theme.inputBorder};
  border-radius: 2px;
  padding: 3px 8px;
  cursor: not-allowed;
  background-color: ${Theme.surfaceSubtle};
  width: 100%;
`;

const ComposerContent = ({
  audit = false,
  filterFieldTitle,
  filterString,
  includeNotes,
  includeOverrides,
  onValueChange,
}: ComposerContentProps) => {
  const [_] = useTranslation();
  filterFieldTitle =
    filterFieldTitle ||
    _(
      'To change the filter, please filter your results on the report page. This filter will not be stored as default.',
    );
  return (
    <>
      <FormGroup title={_('Results Filter')}>
        <FilterField title={filterFieldTitle}>{filterString}</FilterField>
      </FormGroup>
      <FormGroup direction="row" title={_('Include')}>
        <CheckBox
          checked={includeNotes}
          checkedValue={true}
          data-testid="includeNotes"
          name="includeNotes"
          title={_('Notes')}
          unCheckedValue={false}
          onChange={onValueChange}
        />
        {!audit && (
          <CheckBox
            checked={includeOverrides}
            checkedValue={true}
            data-testid="include-overrides"
            name="includeOverrides"
            title={_('Overrides')}
            unCheckedValue={false}
            onChange={onValueChange}
          />
        )}
        <CheckBox
          checked={true}
          checkedValue={true}
          data-testid="include-tls-cert"
          disabled={true}
          name="includeTlsCertificates"
          title={_('TLS Certificates')}
          toolTipTitle={_('TLS Certificates are always included for now')}
          unCheckedValue={false}
          onChange={onValueChange}
        />
      </FormGroup>
    </>
  );
};

export default ComposerContent;
