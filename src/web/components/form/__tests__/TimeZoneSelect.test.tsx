/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {beforeEach, describe, test, expect, testing} from '@gsa/testing';
import {openSelectElement, screen, fireEvent, rendererWith} from 'web/testing';
import {vi} from 'vitest';
import timezones from 'gmp/time-zones';
import TimezoneSelect from 'web/components/form/TimeZoneSelect';
import {shortTimezones} from 'web/testing/timezone-fixture';

const {useGetTimezones} = vi.hoisted(() => ({
  useGetTimezones: vi.fn<() => {data: string[] | undefined}>(),
}));

vi.mock('web/hooks/use-query/timezones', () => ({useGetTimezones}));

beforeEach(() => {
  useGetTimezones.mockReturnValue({data: shortTimezones});
});

describe('TimezoneSelect tests', () => {
  test('should render', () => {
    const {render} = rendererWith();
    const {element} = render(<TimezoneSelect />);

    expect(element).toBeInTheDocument();
  });

  test('should render the full fallback list when no timezone data is available', async () => {
    useGetTimezones.mockReturnValue({data: undefined});
    const {render} = rendererWith();
    render(<TimezoneSelect />);

    await openSelectElement();

    const options = screen.getSelectItemElements();
    expect(options.map(option => option.textContent).sort()).toEqual(
      [...timezones].sort(),
    );
  });

  test('should call onChange handler', async () => {
    const handler = testing.fn();
    const {render} = rendererWith();
    render(<TimezoneSelect onChange={handler} />);

    await openSelectElement();

    const options = screen.getSelectItemElements();
    expect(options.map(option => option.textContent).sort()).toEqual(
      [...shortTimezones].sort(),
    );
    fireEvent.click(screen.getByRole('option', {name: 'Europe/Berlin'}));

    expect(handler).toHaveBeenCalledWith('Europe/Berlin', undefined);
  });

  test('should call onChange handler with name', async () => {
    const handler = testing.fn();
    const {render} = rendererWith();
    render(<TimezoneSelect name="foo" onChange={handler} />);

    await openSelectElement();

    fireEvent.click(screen.getByRole('option', {name: 'Europe/Berlin'}));

    expect(handler).toHaveBeenCalledWith('Europe/Berlin', 'foo');
  });

  test('should render selected value', () => {
    const {render} = rendererWith();
    render(<TimezoneSelect value="Europe/Berlin" />);

    const input = screen.getSelectElement();
    expect(input).toHaveValue('Europe/Berlin');
  });
});
