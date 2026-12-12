/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {contrastRatio, hexToRgb} from 'web/themes/color';
import {deriveTokens, mantineVariables, type ThemeToken} from 'web/themes/derive';
import {type ThemePalette, type ThemeScheme} from 'web/themes/types';

function lab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map(v =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) =>
    t > 216 / 24389 ? t ** (1 / 3) : ((24389 / 27) * t + 16) / 116;
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function de2000(h1: string, h2: string): number {
  const [L1, a1, b1] = lab(h1);
  const [L2, a2, b2] = lab(h2);
  const C1 = Math.hypot(a1, b1),
    C2 = Math.hypot(a2, b2);
  const Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1,
    a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1),
    C2p = Math.hypot(a2p, b2);
  const angle1 = (Math.atan2(b1, a1p) * (180 / Math.PI)) % 360;
  const angle2 = (Math.atan2(b2, a2p) * (180 / Math.PI)) % 360;
  const h1p = angle1 < 0 ? angle1 + 360 : angle1;
  const h2p = angle2 < 0 ? angle2 + 360 : angle2;
  const dLp = L2 - L1,
    dCp = C2p - C1p;
  let dhp = h2p - h1p;
  if (C1p * C2p === 0) dhp = 0;
  else if (dhp > 180) dhp -= 360;
  else if (dhp < -180) dhp += 360;
  const rad = (v: number) => v * (Math.PI / 180);
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));
  const Lbp = (L1 + L2) / 2,
    Cbp = (C1p + C2p) / 2;
  let hbp: number;
  if (C1p * C2p === 0) hbp = h1p + h2p;
  else if (Math.abs(h1p - h2p) <= 180) hbp = (h1p + h2p) / 2;
  else hbp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  const T =
    1 -
    0.17 * Math.cos(rad(hbp - 30)) +
    0.24 * Math.cos(rad(2 * hbp)) +
    0.32 * Math.cos(rad(3 * hbp + 6)) -
    0.2 * Math.cos(rad(4 * hbp - 63));
  const dth = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const Sc = 1 + 0.045 * Cbp,
    Sh = 1 + 0.015 * Cbp * T;
  const Rt = -Math.sin(rad(2 * dth)) * Rc;
  return Math.sqrt(
    (dLp / Sl) ** 2 +
      (dCp / Sc) ** 2 +
      (dHp / Sh) ** 2 +
      Rt * (dCp / Sc) * (dHp / Sh),
  );
}

export function checkPalette(p: ThemePalette, scheme: ThemeScheme): string[] {
  const t = deriveTokens(p, scheme);
  const probs: string[] = [];
  const body: [keyof ThemePalette, keyof ThemePalette, number, string][] = [
    ['text', 'surface', 4.5, 'text/surface'],
    ['text', 'background', 4.5, 'text/background'],
    ['textSecondary', 'surface', 4.5, 'textSecondary/surface'],
    ['textMuted', 'surface', 3.0, 'textMuted/surface (icons, large/secondary)'],
    ['link', 'surface', 4.5, 'link/surface'],
    ['error', 'surface', 4.5, 'error/surface'],
    ['error', 'errorSoft', 4.5, 'error/errorSoft'],
    ['onAccent', 'accent', 4.5, 'onAccent/accent'],
    ['text', 'surfaceAlt', 4.5, 'text/surfaceAlt'],
    ['text', 'infoSoft', 4.5, 'text/infoSoft'],
    ['accent', 'surface', 3.0, 'accent/surface (UI component)'],
  ];
  for (const [fg, bg, need, what] of body) {
    const c = contrastRatio(p[fg], p[bg]);
    if (c < need)
      probs.push(`${what} ${c.toFixed(2)} (need ${need === 3 ? '3.0' : need})`);
  }
  for (const k of ['diffAdded', 'diffRemoved'] as const) {
    const c = contrastRatio(p.text, t[k]);
    if (c < 4.5) probs.push(`text on ${k} ${c.toFixed(2)} < 4.5`);
  }
  const m = mantineVariables(p, scheme);
  const nav =
    scheme === 'dark'
      ? m['--mantine-color-green-9']
      : m['--mantine-color-green-0'];
  const navContrast = contrastRatio(p.accent, nav);
  if (navContrast < 4.5)
    probs.push(`accent on navigation highlight ${navContrast.toFixed(2)} < 4.5`);
  const iconContrast = contrastRatio(t.icon, p.surface);
  if (iconContrast < 4.5)
    probs.push(`icons on surface ${iconContrast.toFixed(2)} < 4.5`);
  const sev = ['critical', 'high', 'medium', 'low', 'log'] as const;
  for (const s of sev.slice(0, -1)) {
    const c = contrastRatio(p[s], p.surface);
    if (c < 3.0) probs.push(`${s} fill vs surface ${c.toFixed(2)} < 3.0`);
  }
  for (const s of sev) {
    const tx =
      t[('severityText' + s[0].toUpperCase() + s.slice(1)) as ThemeToken];
    const c = contrastRatio(p[s], tx);
    if (c < 4.5) probs.push(`${s} label text ${c.toFixed(2)} < 4.5`);
  }
  for (let i = 0; i < sev.length; i++) {
    for (let j = i + 1; j < sev.length; j++) {
      const d = de2000(p[sev[i]], p[sev[j]]);
      if (d < 20) probs.push(`dE ${sev[i]}/${sev[j]} ${d.toFixed(1)} < 20`);
    }
  }
  const progress: [keyof ThemePalette, string][] = [
    ['warning', 'Warn'],
    ['error', 'Error'],
    ['low', 'Low'],
    ['success', 'New'],
    ['neutral', 'Log'],
  ];
  for (const [fill, tok] of progress) {
    const c = contrastRatio(p[fill], t[('progressText' + tok) as ThemeToken]);
    if (c < 4.5) probs.push(`progress text on ${fill} ${c.toFixed(2)} < 4.5`);
  }
  const c = contrastRatio(p.border, t.progressTextTrack);
  if (c < 4.5) probs.push(`progress text on track ${c.toFixed(2)} < 4.5`);
  return probs;
}
