/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

export interface CssDeclaration {
  prop: string;
  value: string;
}

export interface CssRule {
  selector: string;
  declarations: CssDeclaration[];
}

interface Weight {
  important: boolean;
  spec: number[];
  order: number;
}

// Splits a declaration block at the semicolons that are not inside parentheses
// or quotes (a url(data:...;base64,...) has one).
const splitDeclarations = (block: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < block.length; i++) {
    const c = block[i];
    if (quote !== '') {
      if (c === quote && block[i - 1] !== String.fromCharCode(92)) {
        quote = '';
      }
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '(') {
      depth++;
    } else if (c === ')') {
      depth = Math.max(0, depth - 1);
    } else if (c === ';' && depth === 0) {
      parts.push(block.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(block.slice(start));
  return parts;
};

/**
 * The rules of a style sheet, nested ones included: the @media or @keyframes
 * around a rule are dropped, and @font-face comes out as a rule whose selector
 * is "@font-face". Enough for the CSS of the Suricatoos theme and of the font
 * packages (comments are removed; no braces inside a declaration block). The
 * tests use it instead of a CSS library: no dependency that the project does
 * not declare.
 */
export const cssRules = (css: string): CssRule[] => {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRule[] = [];
  for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations: CssDeclaration[] = [];
    for (const part of splitDeclarations(match[2])) {
      const colon = part.indexOf(':');
      if (colon > 0) {
        declarations.push({
          prop: part.slice(0, colon).trim().toLowerCase(),
          value: part.slice(colon + 1).trim(),
        });
      }
    }
    rules.push({selector: match[1].trim(), declarations});
  }
  return rules;
};

// The items of a list of selectors: the parts between the commas that are not
// inside parentheses (a :where(a, b) is one item).
export const selectorItems = (selector: string): string[] => {
  const items: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === '(') {
      depth++;
    } else if (c === ')') {
      depth = Math.max(0, depth - 1);
    } else if (c === ',' && depth === 0) {
      items.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  items.push(selector.slice(start).trim());
  return items.filter(item => item !== '');
};

// The functional pseudo-classes whose specificity comes from their argument
// (Selectors Level 4): :where() counts nothing, and :is(), :not() and :has()
// count as their most specific argument.
const FROM_ARGUMENT = /:(where|is|not|has)\(/i;

// The pseudo-elements of CSS 2, which can also be written with one colon.
const ONE_COLON_PSEUDO_ELEMENTS =
  /:(?:before|after|first-line|first-letter)\b/gi;

const bySpecificity = (a: number[], b: number[]) =>
  a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * The specificity of one item of a list of selectors (selectorItems), as the
 * browser counts it: the ids; then the classes, the attributes and the
 * pseudo-classes; then the types and the pseudo-elements. :where() counts
 * nothing, and :is(), :not() and :has() count as their most specific argument;
 * the universal selector and the combinators count nothing.
 */
export const specificity = (selector: string): [number, number, number] => {
  const count: [number, number, number] = [0, 0, 0];
  let rest = selector;
  for (
    let found = FROM_ARGUMENT.exec(rest);
    found !== null;
    found = FROM_ARGUMENT.exec(rest)
  ) {
    const start = found.index + found[0].length;
    let depth = 1;
    let end = start;
    while (end < rest.length && depth > 0) {
      if (rest[end] === '(') {
        depth++;
      } else if (rest[end] === ')') {
        depth--;
      }
      end++;
    }
    if (found[1].toLowerCase() !== 'where') {
      const strongest = selectorItems(rest.slice(start, end - 1))
        .map(specificity)
        .reduce<number[]>(
          (a, b) => (bySpecificity(a, b) >= 0 ? a : b),
          [0, 0, 0],
        );
      count[0] += strongest[0];
      count[1] += strongest[1];
      count[2] += strongest[2];
    }
    rest = rest.slice(0, found.index) + rest.slice(end);
  }
  const attributes = rest.match(/\[[^\]]*\]/g)?.length ?? 0;
  let bare = rest.replace(/\[[^\]]*\]/g, '');
  const twoColons = bare.match(/::[\w-]+/g)?.length ?? 0;
  bare = bare.replace(/::[\w-]+/g, '');
  const oneColon = bare.match(ONE_COLON_PSEUDO_ELEMENTS)?.length ?? 0;
  bare = bare
    .replace(ONE_COLON_PSEUDO_ELEMENTS, '')
    // the argument of the other functional pseudo-classes (:nth-child(even))
    .replace(/\([^()]*\)/g, '');
  count[0] += bare.match(/#[\w-]+/g)?.length ?? 0;
  count[1] +=
    attributes +
    (bare.match(/\.[\w-]+/g)?.length ?? 0) +
    (bare.match(/:[\w-]+/g)?.length ?? 0);
  count[2] +=
    twoColons +
    oneColon +
    (bare.match(/(?:^|[\s>+~])[a-z][\w-]*/gi)?.length ?? 0);
  return count;
};

// The cascade of the CSS between two declarations: the !important one, then the
// more specific, then the later in the file.
export const stronger = (a: Weight, b: Weight): boolean => {
  if (a.important !== b.important) {
    return a.important;
  }
  for (let i = 0; i < 3; i++) {
    if (a.spec[i] !== b.spec[i]) {
      return a.spec[i] > b.spec[i];
    }
  }
  return a.order > b.order;
};

const IMPORTANT = /\s*!important\s*$/i;

/**
 * The value of a property that the theme gives to an element of the DOM, by the
 * cascade of the CSS (the inline style and the attributes of presentation of SVG
 * are not looked at). jsdom does not know :hover, so the state is a parameter:
 * 1. only the rules with a declaration of the property count (of two in the same
 *    rule, the !important one, then the later one);
 * 2. the selector of a rule is split into its items (selectorItems);
 * 3. an item with :hover counts only with {hover: true}, and is matched without
 *    the :hover;
 * 4. an item without :hover is matched as it is (jsdom matches :disabled); a
 *    pseudo-element matches nothing on the element itself; an item that
 *    Element.matches() refuses as a syntax error (a selector that jsdom does not
 *    take) is left out, and any other error fails, as an element that is not
 *    there;
 * 5. the winner is the strongest by the cascade (stronger), with the specificity
 *    of the item as written (with the :hover, as the browser counts it);
 * 6. the value comes back without the !important, or undefined if no rule matches.
 * A shorthand and its longhands are different properties here: background does
 * not compete with background-color.
 */
export const winningValue = (
  rules: CssRule[],
  element: Element,
  prop: string,
  {hover}: {hover: boolean},
): string | undefined => {
  let best: (Weight & {value: string}) | undefined;
  rules.forEach((rule, order) => {
    const declared = rule.declarations.filter(d => d.prop === prop);
    const declaration =
      declared.filter(d => IMPORTANT.test(d.value)).pop() ?? declared.pop();
    if (declaration === undefined) {
      return;
    }
    for (const item of selectorItems(rule.selector)) {
      const withHover = item.includes(':hover');
      if (withHover && !hover) {
        continue;
      }
      let matches: boolean;
      try {
        matches = element.matches(
          withHover ? item.replace(/:hover/g, '') : item,
        );
      } catch (error) {
        if ((error as Error | undefined)?.name !== 'SyntaxError') {
          throw error;
        }
        continue;
      }
      if (!matches) {
        continue;
      }
      const candidate = {
        important: IMPORTANT.test(declaration.value),
        spec: specificity(item),
        order,
        value: declaration.value.replace(IMPORTANT, '').trim(),
      };
      if (best === undefined || stronger(candidate, best)) {
        best = candidate;
      }
    }
  });
  return best?.value;
};
