/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  describe,
  test,
  expect,
  testing,
  beforeEach,
  afterEach,
} from '@gsa/testing';
import {rendererWith} from 'web/testing';
import Date from 'gmp/models/date';
import {createSession} from 'gmp/testing';
import DateTime from 'web/components/date/DateTime';
import {loadingActions} from 'web/store/usersettings/defaults/actions';
import {
  DATE_FORMAT_STORAGE_KEY,
  TIME_FORMAT_STORAGE_KEY,
  initializeDateTimeFormats,
  setDateTimeFormatPreference,
} from 'web/utils/user-setting-time-date-formatters';

const createGmp = ({getSetting = testing.fn().mockResolvedValue({})} = {}) => ({
  user: {
    getSetting,
  },
  session: createSession({timezone: 'CET'}),
});

describe('DateTime render tests', () => {
  beforeEach(() => {
    initializeDateTimeFormats('date-time-test');
  });

  afterEach(() => {
    initializeDateTimeFormats(undefined);
    localStorage.clear();
  });

  const removeStyleTags = html => {
    let previous;
    do {
      previous = html;
      html = html.replace(/<style[^>]*>.*?<\/style>/g, '');
    } while (html !== previous);
    return html;
  };

  test('should render nothing if date is undefined', () => {
    const {render, store} = rendererWith({gmp: createGmp(), store: true});
    store.dispatch(
      loadingActions.success({
        userinterfacetimeformat: {value: 12},
        userinterfacedateformat: {value: 'wdmy'},
      }),
    );

    const {container} = render(<DateTime />);

    const content = removeStyleTags(container.innerHTML).trim();
    expect(content).toContain('<p>Invalid or no date available</p>');
  });

  test('should render nothing for invalid date', () => {
    // deactivate console.warn for test
    const consoleWarn = console.warn;
    console.warn = () => {};

    const {render, store} = rendererWith({gmp: createGmp(), store: true});
    store.dispatch(
      loadingActions.success({
        userinterfacetimeformat: {value: 12},
        userinterfacedateformat: {value: 'wdmy'},
      }),
    );

    const date = Date('foo');

    expect(date.isValid()).toEqual(false);

    const {container} = render(<DateTime date={date} />);

    const content = removeStyleTags(container.innerHTML).trim();
    expect(content).toContain('<p>Invalid or no date available</p>');

    console.warn = consoleWarn;
  });

  test('should call formatter', () => {
    const formatter = testing.fn().mockReturnValue('foo');

    const {render} = rendererWith({gmp: createGmp(), store: true});

    const date = Date('2019-01-01T12:00:00Z');

    expect(date.isValid()).toEqual(true);

    const {baseElement} = render(
      <DateTime date={date} formatter={formatter} />,
    );

    expect(formatter).toHaveBeenCalledWith(date, 'CET');
    expect(baseElement).toHaveTextContent('foo');
  });

  test('should render timezone on separate lines when showTimezoneAsSeparateLine is true', () => {
    const {render} = rendererWith({gmp: createGmp(), store: true});

    const date = Date('2019-01-01T12:00:00Z');
    expect(date.isValid()).toEqual(true);

    setDateTimeFormatPreference(TIME_FORMAT_STORAGE_KEY, '12');
    setDateTimeFormatPreference(DATE_FORMAT_STORAGE_KEY, 'wdmy');

    const {container} = render(
      <DateTime showTimezoneAsSeparateLine date={date} />,
    );

    const divElement = container.querySelector('div');
    expect(divElement).not.toBeNull();

    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);

    expect(paragraphs[0].textContent).not.toBe('');

    expect(paragraphs[1].textContent).toContain(
      'Central European Standard Time',
    );
  });

  test.each([
    [
      'should render with default formatter',
      {
        userinterfacetimeformat: {value: undefined},
        userinterfacedateformat: {value: undefined},
      },
      'Tue, Jan 1, 2019 1:00 PM Central European Standard Time',
    ],
    [
      'should render with 24 h and WeekDay, Month, Day, Year formatter',
      {
        userinterfacetimeformat: {value: 24},
        userinterfacedateformat: {value: 'wmdy'},
      },
      'Tue, Jan 1, 2019 13:00 Central European Standard Time',
    ],
    [
      'should render with 12 h and WeekDay, Day, Month, Year formatter',
      {
        userinterfacetimeformat: {value: 12},
        userinterfacedateformat: {value: 'wdmy'},
      },
      'Tue, 1 Jan 2019 1:00 PM Central European Standard Time',
    ],
  ])('%s', (_, settings, expectedText) => {
    const {render} = rendererWith({gmp: createGmp(), store: true});

    setDateTimeFormatPreference(
      TIME_FORMAT_STORAGE_KEY,
      String(settings.userinterfacetimeformat.value ?? 'system_default'),
    );
    setDateTimeFormatPreference(
      DATE_FORMAT_STORAGE_KEY,
      String(settings.userinterfacedateformat.value ?? 'system_default'),
    );

    const date = Date('2019-01-01T12:00:00Z');
    expect(date.isValid()).toEqual(true);

    const {baseElement} = render(<DateTime date={date} />);
    expect(baseElement).toHaveTextContent(expectedText);
  });
});
