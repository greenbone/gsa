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
  // While the calendar is open, the field carries the mark that the Esc of the
  // dialog respects, so the first Esc closes only the calendar and the next one
  // the dialog. The popover warns when the calendar opens and closes.
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  // The same Date while the value does not change: a new Date when the mark
  // renders the field again would take the calendar back to the month of the
  // value.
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
      // the mark while the calendar is open
      data-mantine-stop-propagation={isCalendarOpen || undefined}
      data-testid="datepicker-input"
      disabled={disabled}
      label={label}
      locale={language}
      maxDate={isDefined(maxDate) ? maxDate.toDate() : undefined}
      minDate={
        minDate === false || !isDefined(minDate) ? undefined : minDate.toDate()
      }
      // only the two warnings; a trapFocus here would take the focus into the
      // calendar, and the field would stop being the target of the Esc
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
