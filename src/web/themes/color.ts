/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace(/^#+/, '');
  if (h.length === 3)
    h = h
      .split('')
      .map(c => c + c)
      .join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

export function rgbToHex(rgb: readonly number[]): string {
  return (
    '#' +
    rgb
      .map(v =>
        Math.max(0, Math.min(255, Math.floor(v * 255 + 0.5)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(v =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex(ca.map((x, i) => x + (cb[i] - x) * t));
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex).map(v => Math.floor(v * 255 + 0.5));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isHexColor(value: unknown): value is string {
  return (
    typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
  );
}

export function normalizeHex(value: string): string {
  return rgbToHex(hexToRgb(value));
}
