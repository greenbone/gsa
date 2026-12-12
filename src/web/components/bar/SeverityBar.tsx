/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {parseFloat} from 'gmp/parser';
import {isDefined} from 'gmp/utils/identity';
import ProgressBar from 'web/components/bar/ProgressBar';
import useGmp from 'web/hooks/useGmp';
import {severityFormat} from 'web/utils/Render';
import {
  resultSeverityRiskFactor,
  _NA,
  LOG,
  MEDIUM,
  LOW,
  HIGH,
  CRITICAL,
  translateRiskFactor,
  LOG_VALUE,
  type ResultSeverityRiskFactor,
} from 'web/utils/severity';
import Theme from 'web/utils/theme';

interface SeverityBarProps {
  severity?: number | string;
  toolTip?: string;
}

// Bars keep white fallbacks; labels use black for Medium.
const SEVERITY_BAR_TEXT = {
  critical: 'var(--gsa-severityTextCritical, #fff)',
  high: 'var(--gsa-severityTextHigh, #fff)',
  medium: 'var(--gsa-severityTextMedium, #fff)',
  low: 'var(--gsa-severityTextLow, #fff)',
  log: 'var(--gsa-severityTextLog, #fff)',
};

const SeverityBar = ({severity, toolTip}: SeverityBarProps) => {
  const gmp = useGmp();
  const severityRating = gmp.settings.severityRating;
  let cvss: number | undefined;
  let threat: ResultSeverityRiskFactor | undefined;
  let title: string;

  if (isDefined(severity)) {
    cvss = parseFloat(severity);
  }

  if (isDefined(cvss)) {
    threat = resultSeverityRiskFactor(cvss, severityRating);
    title = translateRiskFactor(threat);
  } else {
    title = `${_NA}`;
  }

  const fill = isDefined(cvss) && cvss > 0 ? cvss * 10 : 0;

  let text: string;
  if (!isDefined(cvss) || cvss < LOG_VALUE) {
    text = title;
  } else {
    text = severityFormat(cvss) + ' (' + title + ')';
  }

  let background: string;
  let textColor: string | undefined;
  if (threat === LOG) {
    background = Theme.severityClassLog;
    textColor = SEVERITY_BAR_TEXT.log;
  } else if (threat === MEDIUM) {
    background = Theme.severityClassMedium;
    textColor = SEVERITY_BAR_TEXT.medium;
  } else if (threat === HIGH) {
    background = Theme.severityClassHigh;
    textColor = SEVERITY_BAR_TEXT.high;
  } else if (threat === CRITICAL) {
    background = Theme.severityClassCritical;
    textColor = SEVERITY_BAR_TEXT.critical;
  } else {
    background = Theme.severityClassLow;
    if (threat === LOW) {
      textColor = SEVERITY_BAR_TEXT.low;
    }
  }

  const toolTipText = isDefined(toolTip) ? toolTip : title;

  return (
    <ProgressBar
      background={background}
      progress={fill}
      textColor={textColor}
      title={toolTipText}
    >
      {text}
    </ProgressBar>
  );
};

export default SeverityBar;
