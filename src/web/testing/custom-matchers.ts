/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type TestingLibraryMatchers} from '@testing-library/jest-dom/matchers';
import {expect} from 'vitest';

/**
 * Convert hex color to rgb format for getComputedStyle comparison
 * Handles both 3-character (#fff) and 6-character (#ffffff) hex codes
 */
export const hexToRgb = (hex: string): string => {
  const expandedHex = hex.replace(
    /^#?([a-f\d])([a-f\d])([a-f\d])$/i,
    (_, r, g, b) => `#${r}${r}${g}${g}${b}${b}`,
  );
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(expandedHex);
  if (!result) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return `rgb(${Number.parseInt(result[1], 16)}, ${Number.parseInt(result[2], 16)}, ${Number.parseInt(result[3], 16)})`;
};

export const cssColorToRgb = (color: string): string => {
  const element = document.createElement('div');
  element.style.color = color;
  document.body.appendChild(element);
  const computedColor = getComputedStyle(element).color;
  element.remove();
  return computedColor;
};

function matchColor(
  actualValue: string,
  color: string,
  normalize: (value: string) => string,
  contains = false,
) {
  const variable = /^var\(--[\w-]+,\s*(.+)\)$/.exec(color);
  if (variable !== null && actualValue.includes(color)) {
    return {expectedValue: color, pass: true};
  }
  const expectedValue = normalize(variable ? variable[1] : color);
  const pass = contains
    ? actualValue.includes(expectedValue)
    : actualValue === expectedValue;
  return {expectedValue, pass};
}

/**
 * Custom matcher to check computed style property
 */
function toHaveComputedStyle(
  this,
  element: HTMLElement,
  property: string,
  expectedValue: string,
) {
  const actualValue = getComputedStyle(element).getPropertyValue(property);

  const pass = actualValue === expectedValue;

  if (pass) {
    return {
      message: () =>
        `expected element not to have ${property}: ${expectedValue}, but got ${actualValue}`,
      pass: true,
    };
  } else {
    return {
      message: () =>
        `expected element to have ${property}: ${expectedValue}, but got ${actualValue}`,
      pass: false,
    };
  }
}

/**
 * Custom matcher to check computed background color
 */
function toHaveBackgroundColor(this, element: HTMLElement, color: string) {
  const actualValue =
    getComputedStyle(element).getPropertyValue('background-color');
  const {expectedValue, pass} = matchColor(actualValue, color, cssColorToRgb);

  if (pass) {
    return {
      message: () =>
        `expected element not to have background-color: ${color} (${expectedValue}), but got ${actualValue}`,
      pass: true,
    };
  } else {
    return {
      message: () =>
        `expected element to have background-color: ${color} (${expectedValue}), but got ${actualValue}`,
      pass: false,
    };
  }
}

/**
 * Custom matcher to check computed border color
 */
function toHaveBorderColor(this, element: HTMLElement, color: string) {
  const actualValue =
    getComputedStyle(element).getPropertyValue('border-color');
  const {expectedValue, pass} = matchColor(actualValue, color, cssColorToRgb);

  if (pass) {
    return {
      message: () =>
        `expected element not to have border-color: ${color} (${expectedValue}), but got ${actualValue}`,
      pass: true,
    };
  } else {
    return {
      message: () =>
        `expected element to have border-color: ${color} (${expectedValue}), but got ${actualValue}`,
      pass: false,
    };
  }
}

/**
 * Custom matcher to check computed text color
 */
function toHaveColor(this, element: HTMLElement, color: string) {
  const actualValue = getComputedStyle(element).getPropertyValue('color');
  const {expectedValue, pass} = matchColor(actualValue, color, cssColorToRgb);

  if (pass) {
    return {
      message: () =>
        `expected element not to have color: ${color} (${expectedValue}), but got ${actualValue}`,
      pass: true,
    };
  } else {
    return {
      message: () =>
        `expected element to have color: ${color} (${expectedValue}), but got ${actualValue}`,
      pass: false,
    };
  }
}

function toBackgroundGradientContainColor(
  this,
  actualValue: string,
  hex: string,
) {
  const {expectedValue: expectedColor, pass} = matchColor(
    actualValue,
    hex,
    hexToRgb,
    true,
  );

  if (pass) {
    return {
      message: () =>
        `expected background gradient not to contain color: ${hex} (${expectedColor}), but got ${actualValue}`,
      pass: true,
    };
  } else {
    return {
      message: () =>
        `expected background gradient to contain color: ${hex} (${expectedColor}), but got ${actualValue}`,
      pass: false,
    };
  }
}

function toHaveStyleWithColor(
  this,
  element: HTMLElement,
  property: string,
  hex: string,
) {
  const actualValue = getComputedStyle(element).getPropertyValue(property);
  const {expectedValue: expectedColor, pass} = matchColor(
    actualValue,
    hex,
    hexToRgb,
    true,
  );

  if (pass) {
    return {
      message: () =>
        `expected element not to have ${property} containing color: ${hex} (${expectedColor}), but got ${actualValue}`,
      pass: true,
    };
  } else {
    return {
      message: () =>
        `expected element to have ${property} containing color: ${hex} (${expectedColor}), but got ${actualValue}`,
      pass: false,
    };
  }
}

// Extend expect with custom matchers
expect.extend({
  toHaveComputedStyle,
  toHaveBackgroundColor,
  toHaveBorderColor,
  toHaveColor,
  toBackgroundGradientContainColor,
  toHaveStyleWithColor,
});

// Declare custom matcher types for TypeScript
declare module 'vitest' {
  interface Assertion<R, T> extends TestingLibraryMatchers<unknown, R> {
    toHaveComputedStyle(property: string, expectedValue: string): R;
    toHaveBackgroundColor(hex: string): R;
    toHaveBorderColor(hex: string): R;
    toHaveColor(hex: string): R;
    toBackgroundGradientContainColor(hex: string): R;
    toHaveStyleWithColor(property: string, hex: string): R;
  }

  interface AsymmetricMatchersContaining {
    toHaveComputedStyle(property: string, expectedValue: string): unknown;
    toHaveBackgroundColor(hex: string): unknown;
    toHaveBorderColor(hex: string): unknown;
    toHaveColor(hex: string): unknown;
    toBackgroundGradientContainColor(hex: string): unknown;
    toHaveStyleWithColor(property: string, hex: string): unknown;
  }
}
