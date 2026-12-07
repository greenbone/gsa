/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {_l} from 'gmp/locale/lang';
import createLabel from 'web/components/label/Label';
import Theme from 'web/utils/theme';

const CriticalLabel = createLabel(
  Theme.severityClassCritical,
  Theme.severityClassCritical,
  Theme.severityTextCritical,
  'severity-class-Critical',
  _l('Critical'),
);
const HighLabel = createLabel(
  Theme.severityClassHigh,
  Theme.severityClassHigh,
  Theme.severityTextHigh,
  'severity-class-High',
  _l('High'),
);
const MediumLabel = createLabel(
  Theme.severityClassMedium,
  Theme.severityClassMedium,
  Theme.severityTextMedium,
  'severity-class-Medium',
  _l('Medium'),
);
const LowLabel = createLabel(
  Theme.severityClassLow,
  Theme.severityClassLow,
  Theme.severityTextLow,
  'severity-class-Low',
  _l('Low'),
);
const LogLabel = createLabel(
  Theme.severityClassLog,
  Theme.severityClassLog,
  Theme.severityTextLog,
  'severity-class-Log',
  _l('Log'),
);
const FalsePositiveLabel = createLabel(
  Theme.mediumGray,
  Theme.mediumGray,
  Theme.white,
  'severity-class-False-Positive',
  _l('False Pos.'),
);

export const SeverityClassLabel = {
  Critical: CriticalLabel,
  High: HighLabel,
  Medium: MediumLabel,
  Low: LowLabel,
  Log: LogLabel,
  FalsePositive: FalsePositiveLabel,
};

export default SeverityClassLabel;
