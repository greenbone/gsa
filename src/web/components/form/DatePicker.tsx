/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback, useMemo, useState} from 'react';
import {DatePickerInput} from '@greenbone/ui-lib';
import {type DateValue} from '@mantine/dates';
import date, {type Date} from 'gmp/models/date';
import {isDefined} from 'gmp/utils/identity';
import useLanguage from 'web/hooks/useLanguage';

interface DatePickerComponentProps {
  disabled?: boolean;
  minDate?: Date | false;
  maxDate?: Date;
  name: string;
  value?: Date;
  onChange?: (value: Date, name: string) => void;
  label?: string;
}

const DatePickerComponent = ({
  disabled,
  minDate = date(),
  maxDate = date().add(3, 'years'),
  name,
  value = date(),
  onChange,
  label = '',
}: DatePickerComponentProps) => {
  const [language] = useLanguage();
  // Suricatoos: while the calendar is open, the field carries the mark that the
  // Esc of the dialog respects, so the first Esc closes only the calendar, and
  // the next one the dialog (§6.2 of the design). The popover warns when the
  // calendar opens and closes.
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  // Suricatoos: the same Date while the value does not change. The mark makes
  // the field render again when the calendar opens and closes, and a new Date
  // would take the calendar back to the month of the value (§6.2 of the design)
  const valueDate = useMemo(() => value.toDate(), [value]);
  const handleChange = useCallback(
    (newValue: DateValue) => {
      if (isDefined(onChange)) {
        const valueToPass = date(newValue);
        onChange(valueToPass, name);
      }
    },
    [name, onChange],
  );

  return (
    <DatePickerInput
      // Suricatoos: the mark while the calendar is open (§6.2 of the design)
      data-mantine-stop-propagation={isCalendarOpen || undefined}
      data-testid="datepicker-input"
      disabled={disabled}
      label={label}
      locale={language}
      maxDate={isDefined(maxDate) ? maxDate.toDate() : undefined}
      minDate={
        minDate === false || !isDefined(minDate) ? undefined : minDate.toDate()
      }
      // Suricatoos: only the two warnings; a trapFocus here would take the focus
      // into the calendar, and the field would stop being the target of the Esc
      popoverProps={{
        onOpen: () => setIsCalendarOpen(true),
        onClose: () => setIsCalendarOpen(false),
      }}
      value={valueDate}
      onChange={handleChange}
    />
  );
};

export default DatePickerComponent;
