/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// @vitest-environment node

import {describe, test, expect} from '@gsa/testing';
import date, {type Date} from 'gmp/models/date';
import {
  ipToNumber,
  getProperty,
  getValue,
  makeCompareString,
  makeCompareNumber,
  makeCompareIp,
  makeCompareSeverity,
  makeCompareDate,
  makeComparePort,
} from 'web/utils/sort';

describe('ipToNumber tests', () => {
  test('should convert ipv4 to number', () => {
    expect(ipToNumber('192.168.1.1')).toEqual(3232235777);
    expect(ipToNumber('192.168.1.2')).toEqual(3232235778);
  });

  test('should pass through invalid ip addresses', () => {
    expect(ipToNumber('foo')).toEqual('foo');
    expect(ipToNumber('192.168.1.')).toEqual('192.168.1.');
    expect(ipToNumber('a.168.1.1')).toEqual('a.168.1.1');
    expect(ipToNumber('192.a.1.1')).toEqual('192.a.1.1');
    expect(ipToNumber('192.168.a.1')).toEqual('192.168.a.1');
    expect(ipToNumber('192.168.1.a')).toEqual('192.168.1.a');
  });

  test('should pass through ipv6 address', () => {
    expect(ipToNumber('fe80::ccf8:4cc7:a11a:76a')).toEqual(
      'fe80::ccf8:4cc7:a11a:76a',
    );
  });

  test('should return undefined for undefined ip', () => {
    expect(ipToNumber()).toBeUndefined();
  });
});

describe('getProperty tests', () => {
  test('should get property by name', () => {
    expect(getProperty({value: 1}, 'value')).toEqual(1);
    expect(getProperty({foo: 'bar'}, 'foo')).toEqual('bar');
  });

  test('should get property by function', () => {
    expect(getProperty({value: 1}, obj => obj.value)).toEqual(1);
    expect(getProperty({foo: 'bar'}, obj => obj.foo)).toEqual('bar');
  });

  test('should return undefined for unknown properties', () => {
    expect(getProperty({value: 1}, 'foo')).toBeUndefined();
    expect(
      getProperty({value: 1}, (obj: {value: number; foo?: unknown}) => obj.foo),
    ).toBeUndefined();
    expect(
      getProperty(undefined, (obj: {foo?: unknown} | undefined) => obj?.foo),
    ).toBeUndefined();
  });
});

describe('getValue tests', () => {
  test('should return value for property', () => {
    expect(getValue((v: string) => v, {foo: 'bar'}, 'foo')).toEqual('bar');
    expect(
      getValue(
        (v: string) => v,
        {foo: 'bar'},
        (obj: {foo: string}) => obj.foo,
      ),
    ).toEqual('bar');
  });

  test('should return string for property', () => {
    expect(getValue(v => '' + v, {a: 1}, 'a')).toEqual('1');
    expect(
      getValue(
        v => '' + v,
        {a: 1},
        obj => obj.a,
      ),
    ).toEqual('1');
  });

  test('should return undefined for unknown property', () => {
    expect(getValue((v: string) => v, {foo: 'bar'}, 'bar')).toBeUndefined();
    expect(
      getValue<
        {foo: string; bar?: string},
        string | undefined,
        string | undefined
      >(
        (v?: string) => v,
        {foo: 'bar'},
        (obj: {foo: string; bar?: string}) => obj.bar,
      ),
    ).toBeUndefined();
  });

  test('should return default for unknown property', () => {
    expect(getValue((v: string) => v, {foo: 'bar'}, 'bar', 'ipsum')).toEqual(
      'ipsum',
    );
    expect(
      getValue<
        {foo: string; bar?: string},
        string | undefined,
        string | undefined
      >(
        (v?: string) => v,
        {foo: 'bar'},
        (obj: {foo: string; bar?: string}) => obj.bar,
        'ipsum',
      ),
    ).toEqual('ipsum');
  });
});

describe('makeCompareString tests', () => {
  test('should compare strings asc', () => {
    const objA = {
      value: 'a',
    };
    const objB = {
      value: 'b',
    };
    const objC = {
      value: 'a',
    };
    const objD = {
      value: 1, // will be converted to string
    };
    const objE = {
      value: undefined,
    };
    const objF = {
      value: 'z',
    };

    const compareValues = makeCompareString('value')();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(1);
    expect(compareValues(objE, objA)).toEqual(-1);
    expect(compareValues(objA, objE)).toEqual(1);
    expect(compareValues(objE, objF)).toEqual(-1);
    expect(compareValues(objF, objE)).toEqual(1);
  });

  test('should compare strings desc', () => {
    const objA = {
      value: 'a',
    };
    const objB = {
      value: 'b',
    };
    const objC = {
      value: 'a',
    };
    const objD = {
      value: 1, // will be converted to string
    };
    const objE = {
      value: undefined,
    };
    const objF = {
      value: 'z',
    };

    const compareValues = makeCompareString('value')(true);
    expect(compareValues(objA, objB)).toEqual(1);
    expect(compareValues(objB, objA)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(-1);
    expect(compareValues(objE, objA)).toEqual(1);
    expect(compareValues(objA, objE)).toEqual(-1);
    expect(compareValues(objE, objF)).toEqual(1);
    expect(compareValues(objF, objE)).toEqual(-1);
  });
});

describe('makeCompareNumber tests', () => {
  test('should compare numbers asc', () => {
    const objA = {
      value: 1,
    };
    const objB = {
      value: 2,
    };
    const objC = {
      value: 1,
    };
    const objD = {
      value: '1', // will be converted to number
    };

    const compareValues = makeCompareNumber(
      (obj: {value?: number | string}) => obj.value,
    )();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });

  test('should compare numbers desc', () => {
    const objA = {
      value: 1,
    };
    const objB = {
      value: 2,
    };
    const objC = {
      value: 1,
    };
    const objD = {
      value: '1', // will be converted to number
    };

    const compareValues = makeCompareNumber(
      (obj: {value?: number | string}) => obj.value,
    )(true);
    expect(compareValues(objA, objB)).toEqual(1);
    expect(compareValues(objB, objA)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });
});

describe('makeCompareIp tests', () => {
  test('should compare IPs asc', () => {
    const objA = {
      value: '192.168.1.1',
    };
    const objB = {
      value: '192.168.1.2',
    };
    const objC = {
      value: '192.168.1.1',
    };
    const objD = {
      value: 'foo',
    };

    const compareValues = makeCompareIp<{value?: string}>(
      (obj: {value?: string}) => obj.value,
    )();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });

  test('should compare IPs desc', () => {
    const objA = {
      value: '192.168.1.1',
    };
    const objB = {
      value: '192.168.1.2',
    };
    const objC = {
      value: '192.168.1.1',
    };
    const objD = {
      value: 'foo',
    };

    const compareValues = makeCompareIp((obj: {value?: string}) => obj.value)(
      true,
    );
    expect(compareValues(objA, objB)).toEqual(1);
    expect(compareValues(objB, objA)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });

  test('should compare IPs with default for undefined value', () => {
    const objA = {
      value: '192.168.1.1',
    };
    const objB = {
      value: '192.168.1.2',
    };
    const objC = {
      value: '192.168.1.1',
    };
    const objD = {
      value: undefined,
      foo: 'bar',
    };

    const compareValues = makeCompareIp(
      'value',
      ipToNumber('192.168.1.99') as number,
    )();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(-1);
  });
});

describe('makeCompareSeverity tests', () => {
  test('should compare severity asc', () => {
    const objA = {
      severity: 1,
    };
    const objB = {
      severity: 2,
    };
    const objC = {
      severity: 1,
    };
    const objD = {
      severity: '1', // will be converted to number
    };

    const compareValues = makeCompareSeverity()();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });

  test('should compare severity desc', () => {
    const objA = {
      severity: 1,
    };
    const objB = {
      severity: 2,
    };
    const objC = {
      severity: 1,
    };
    const objD = {
      severity: '1', // will be converted to number
    };

    const compareValues = makeCompareSeverity()(true);
    expect(compareValues(objA, objB)).toEqual(1);
    expect(compareValues(objB, objA)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });

  test('should compare with default severity', () => {
    const objA = {
      severity: 1,
    };
    const objB = {
      severity: 2,
    };
    const objC = {
      severity: 1,
    };
    const objD = {}; // will use default severity of 0

    const compareValues = makeCompareSeverity()();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(1);
  });

  test('should compare severity with property function', () => {
    const objA = {
      value: 1,
    };
    const objB = {
      value: 2,
    };
    const objC = {
      value: 1,
    };
    const objD = {
      value: '1', // will be converted to number
    };

    const compareValues = makeCompareSeverity(
      (obj: {value?: string | number}) => obj.value,
    )();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });
});

describe('makeCompareDate tests', () => {
  test('should compare dates asc', () => {
    const objA = {
      value: date('2017-01-01'),
    };
    const objB = {
      value: date('2018-01-01'),
    };
    const objC = {
      value: date('2017-01-01'),
    };
    const objD = {};

    const compareValues = makeCompareDate((obj: {value?: Date}) => obj.value)();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objB, objA)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });

  test('should compare dates desc', () => {
    const objA = {
      value: date('2017-01-01'),
    };
    const objB = {
      value: date('2018-01-01'),
    };
    const objC = {
      value: date('2017-01-01'),
    };
    const objD = {};

    const compareValues = makeCompareDate((obj: {value?: Date}) => obj.value)(
      true,
    );
    expect(compareValues(objA, objB)).toEqual(1);
    expect(compareValues(objB, objA)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(0);
  });
});

describe('makeComparePort tests', () => {
  test('should compare ports asc', () => {
    const objA = {
      value: 80,
    };
    const objB = {
      value: 666,
    };
    const objC = {
      value: 80,
    };
    const objD = {};
    const objE = {
      value: 22,
    };

    const compareValues = makeComparePort(
      (obj: {value?: number | string}) => obj.value,
    )();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(1);
    expect(compareValues(objA, objE)).toEqual(1);
  });

  test('should compare ports desc', () => {
    const objA = {
      value: 80,
    };
    const objB = {
      value: 666,
    };
    const objC = {
      value: 80,
    };
    const objD = {};
    const objE = {
      value: 22,
    };

    const compareValues = makeComparePort(
      (obj: {value?: number | string}) => obj.value,
    )(true);
    expect(compareValues(objA, objB)).toEqual(1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(-1);
    expect(compareValues(objA, objE)).toEqual(-1);
  });

  test('should compare ports as string', () => {
    const objA = {
      value: '80',
    };
    const objB = {
      value: 666,
    };
    const objC = {
      value: 80,
    };
    const objD = {};
    const objE = {
      value: '22',
    };
    const objF = {
      value: 'foo',
    };

    const compareValues = makeComparePort(
      (obj: {value?: number | string}) => obj.value,
    )();
    expect(compareValues(objA, objB)).toEqual(-1);
    expect(compareValues(objA, objC)).toEqual(0);
    expect(compareValues(objA, objD)).toEqual(1);
    expect(compareValues(objA, objE)).toEqual(1);
    expect(compareValues(objA, objF)).toEqual(1);
    expect(compareValues(objD, objF)).toEqual(0);
  });
});
