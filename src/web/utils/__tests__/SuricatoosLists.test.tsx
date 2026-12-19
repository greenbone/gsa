/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

// The lists of the Suricatoos (§6.2 of the design): the title of the section
// without the big icon, the line of the filter hidden by the theme, the frame of
// the empty list, and the expanded row and the footer in the dark scheme.

import {describe, expect, test} from '@gsa/testing';
import {rendererWith, screen, within} from 'web/testing';
import fs from 'node:fs';
import path from 'node:path';
import CollectionCounts from 'gmp/collection/collection-counts';
import QueryFilter from 'gmp/models/filter/query-filter';
import type Model from 'gmp/models/model';
import Role from 'gmp/models/role';
import {createSession} from 'gmp/testing';
import {TaskIcon} from 'web/components/icon';
import SectionHeader from 'web/components/section/SectionHeader';
import StripedTable from 'web/components/table/StripedTable';
import TableBody from 'web/components/table/TableBody';
import TableData from 'web/components/table/TableData';
import TableFooter from 'web/components/table/TableFooter';
import TableRow from 'web/components/table/TableRow';
import withRowDetails from 'web/entities/withRowDetails';
import RoleTable from 'web/pages/roles/RoleTable';
import {
  cssRules,
  selectorItems,
  winningValue,
} from 'web/testing/suricatoos-css';

const theme = cssRules(
  fs.readFileSync(
    path.join(process.cwd(), 'public/suricatoos-theme.css'),
    'utf8',
  ),
);

// the rules of the CSS that styled-components wrote in the document, which
// comes after the theme in the browser
const styledRules = () =>
  cssRules(
    [...document.head.querySelectorAll('style')]
      .map(style => style.textContent ?? '')
      .join('\n'),
  );

// The dark scheme on the root while `measure` runs. The provider of the tests
// writes its scheme (light) on the root when it mounts: the dark one goes on
// after the render.
const inDarkScheme = (measure: () => void) => {
  const root = document.documentElement;
  const before = root.getAttribute('data-mantine-color-scheme');
  root.setAttribute('data-mantine-color-scheme', 'dark');
  try {
    measure();
  } finally {
    if (before === null) {
      root.removeAttribute('data-mantine-color-scheme');
    } else {
      root.setAttribute('data-mantine-color-scheme', before);
    }
  }
};

// The background that wins on an element, still or under the mouse, by the
// cascade of the theme followed by the CSS of styled-components. The helper of
// the cascade takes background and background-color as different properties;
// the stripes and the highlight of the theme use the shorthand, and the expanded
// row the longhand, so here every background counts as a background-color.
const paint = (element: Element, hover = false): string | undefined =>
  winningValue(
    [...theme, ...styledRules()].map(rule => ({
      ...rule,
      declarations: rule.declarations.map(d =>
        d.prop === 'background' ? {...d, prop: 'background-color'} : d,
      ),
    })),
    element,
    'background-color',
    {hover},
  );

// the rule of the theme whose selector names the attribute, and its
// declarations as "prop: value"
const ruleOf = (attribute: string) =>
  theme.find(r => r.selector.includes(`[${attribute}]`));
const declarationsOf = (attribute: string) =>
  ruleOf(attribute)?.declarations.map(d => `${d.prop}: ${d.value}`);

// an element with the attribute put straight in the body: a rule that asks for
// an ancestor does not match it (the portals of the cards and dialogs)
const matchesWithNoAncestor = (attribute: string) => {
  const element = document.createElement('div');
  element.setAttribute(attribute, '');
  document.body.appendChild(element);
  try {
    return element.matches(ruleOf(attribute)?.selector as string);
  } finally {
    element.remove();
  }
};

describe('the title of the section', () => {
  test('the SectionHeader marks the big icon', () => {
    const {render} = rendererWith({});
    render(<SectionHeader img={<TaskIcon size="large" />} title="Tasks" />);
    const marked = document.querySelector('[data-sur-icone-secao]');
    expect(marked).not.toBeNull();
    expect(marked?.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('heading', {level: 2})).toHaveTextContent('Tasks');
    // the mark is on the icon only: the title stays out of it
    expect(
      screen.getByText('Tasks').closest('[data-sur-icone-secao]'),
    ).toBeNull();
  });

  test('the theme hides the big icon of the title, with no ancestor', () => {
    expect(declarationsOf('data-sur-icone-secao')).toEqual([
      'display: none !important',
    ]);
    expect(matchesWithNoAncestor('data-sur-icone-secao')).toBe(true);
  });

  test('the title of the section stays in Space Grotesk', () => {
    const {render} = rendererWith({});
    render(<SectionHeader img={<TaskIcon size="large" />} title="Tasks" />);
    const headings = theme.find(r => r.selector === 'h1,h2,h3,h4,h5,h6');
    expect(
      headings?.declarations.find(d => d.prop === 'font-family')?.value,
    ).toMatch(/^'Space Grotesk',/);
    expect(
      screen.getByRole('heading', {level: 2}).matches('h1,h2,h3,h4,h5,h6'),
    ).toBe(true);
  });

  // The title beside the info box of a detail (§6.2 of the design): the header
  // breaks its line, and the text of the title breaks between words. The
  // cascade is measured with the rules of the theme followed by the CSS that
  // styled-components wrote in the document, which comes after the theme in
  // the browser.
  const cascade = (element: Element, prop: string) =>
    winningValue([...theme, ...styledRules()], element, prop, {hover: false});

  // the header of the section as drawn, found by what exists before the marks
  const TITLE = 'Report: Tue, Dec 1';
  const renderHeader = () => {
    const {render} = rendererWith({});
    render(
      <SectionHeader title={TITLE}>
        <table data-testid="box" />
      </SectionHeader>,
    );
    return {
      header: document.querySelector('.section-header') as HTMLElement,
      text: screen.getByText(TITLE),
      heading: screen.getByRole('heading', {level: 2}),
      box: screen.getByTestId('box'),
    };
  };

  test('the SectionHeader marks the header and the text of its title, and the box stays out of the title', () => {
    const {header, text, heading, box} = renderHeader();
    expect(header).toHaveAttribute('data-sur-secao', '');
    expect(box.parentElement).toBe(header);
    expect(text).toHaveAttribute('data-sur-secao-titulo', '');
    expect(heading).toContainElement(text);
    expect(heading).not.toContainElement(box);
  });

  test('the header as drawn breaks its line, with room between the title and the box', () => {
    const {header} = renderHeader();
    expect(cascade(header, 'flex-wrap')).toBe('wrap');
    expect(cascade(header, 'row-gap')).toBe('8px');
    expect(cascade(header, 'column-gap')).toBe('16px');
    // prevention: the withLayout writes the flex-wrap in the class of the
    // upstream when it gets the prop wrap
    expect(declarationsOf('data-sur-secao')).toContain(
      'flex-wrap: wrap !important',
    );
  });

  test('the text of the title as drawn breaks between words, over the break-all of the upstream', () => {
    const {text} = renderHeader();
    expect(cascade(text, 'word-break')).toBe('normal');
    expect(cascade(text, 'overflow-wrap')).toBe('anywhere');
  });
});

// The RoleTable of the upstream, drawn as in RoleTable.test.tsx: with no item or
// one, the counts of the collection and a filter.
const renderRoles = ({
  entities,
  counts,
}: {
  entities: Role[];
  counts?: CollectionCounts;
}) => {
  const {render} = rendererWith({
    store: true,
    capabilities: true,
    gmp: {session: createSession()},
  });
  return render(
    <RoleTable
      entities={entities}
      entitiesCounts={counts}
      filter={QueryFilter.fromString('name=x')}
    />,
  );
};

const ONE_ROLE = () => [new Role({id: '1', name: 'Role 1'})];

describe('the line of the filter', () => {
  test.each([
    ['without items', [] as Role[], 0],
    ['with items', ONE_ROLE(), 1],
  ])(
    'the EntitiesTable marks the line of the filter, %s',
    (_case, entities, length) => {
      renderRoles({
        entities,
        counts: new CollectionCounts({
          first: 1,
          all: 1,
          filtered: length,
          length,
          rows: 10,
        }),
      });
      const filterText = document.querySelector('[data-sur-filtro]');
      expect(filterText?.textContent).toBe('(Applied filter: name=x)');
      expect(filterText?.closest('[data-sur-rodape-tabela]')).not.toBeNull();
    },
  );

  test('the theme hides the text of the filter and keeps the pagination on the right', () => {
    expect(declarationsOf('data-sur-filtro')).toEqual([
      'display: none !important',
    ]);
    expect(declarationsOf('data-sur-rodape-tabela')).toEqual([
      'justify-content: flex-end !important',
    ]);
    expect(matchesWithNoAncestor('data-sur-filtro')).toBe(true);
    expect(matchesWithNoAncestor('data-sur-rodape-tabela')).toBe(true);
    renderRoles({
      entities: ONE_ROLE(),
      counts: new CollectionCounts({
        first: 1,
        all: 1,
        filtered: 1,
        length: 1,
        rows: 10,
      }),
    });
    const footer = document.querySelector(
      '[data-sur-rodape-tabela]',
    ) as HTMLElement;
    expect(footer.querySelector('[data-sur-filtro]')).not.toBeNull();
    // the pagination stays out of what the theme hides (Review Focus 4)
    expect(
      within(footer).getByTitle('Next').closest('[data-sur-filtro]'),
    ).toBeNull();
  });
});

// the declarations of the rule of the theme with exactly this selector
const declarationsOfSelector = (selector: string) =>
  theme
    .find(r => r.selector === selector)
    ?.declarations.map(d => `${d.prop}: ${d.value}`) ?? [];

describe('the empty list', () => {
  test("the empty list shows today's text inside the frame", () => {
    renderRoles({entities: []});
    const frame = document.querySelector(
      '[data-sur-lista-vazia]',
    ) as HTMLElement;
    expect(frame).toHaveTextContent('No Roles available');
    expect(within(frame).queryByRole('button')).toBeNull();
  });

  describe('the second line shows only when the filter hid every item', () => {
    test('all 5 and filtered 0: it shows, inside the frame', () => {
      renderRoles({
        entities: [],
        counts: new CollectionCounts({all: 5, filtered: 0}),
      });
      const line = screen.getByText('The filter hid all items.');
      expect(line).toHaveAttribute('data-sur-lista-vazia-filtro');
      expect(line.closest('[data-sur-lista-vazia]')).not.toBeNull();
    });

    test('all 0 and filtered 0: it does not show', () => {
      renderRoles({
        entities: [],
        counts: new CollectionCounts({all: 0, filtered: 0}),
      });
      expect(document.querySelector('[data-sur-lista-vazia]')).not.toBeNull();
      expect(screen.queryByText('The filter hid all items.')).toBeNull();
    });

    test('without the counts: it does not show', () => {
      renderRoles({entities: []});
      expect(document.querySelector('[data-sur-lista-vazia]')).not.toBeNull();
      expect(screen.queryByText('The filter hid all items.')).toBeNull();
    });

    test('a page beyond the end (filtered 3, none on the page): it does not show', () => {
      renderRoles({
        entities: [],
        counts: new CollectionCounts({
          first: 11,
          all: 5,
          filtered: 3,
          length: 0,
          rows: 10,
        }),
      });
      expect(document.querySelector('[data-sur-lista-vazia]')).not.toBeNull();
      expect(screen.queryByText('The filter hid all items.')).toBeNull();
    });
  });

  test('the frame and its second line take the tokens', () => {
    // The frame centers its two lines (align-items) and the text of a line that
    // wraps (text-align); the EmptyTitle is a flex box whose own justify-content,
    // from its styled class, wins over a rule of the theme of the same specificity.
    expect(declarationsOfSelector('[data-sur-lista-vazia]')).toEqual([
      'display: flex',
      'flex-direction: column',
      'align-items: center',
      'gap: 4px',
      'margin: 12px 0 20px',
      'padding: 24px 16px',
      'border: 1px dashed var(--sur-control-border)',
      'border-radius: var(--sur-radius)',
      'background: var(--sur-surface)',
      'text-align: center',
    ]);
    expect(declarationsOfSelector('[data-sur-lista-vazia] > *')).toEqual([
      'margin: 0 !important',
    ]);
    expect(declarationsOfSelector('[data-sur-lista-vazia-filtro]')).toEqual([
      'color: var(--sur-text-dim)',
    ]);
  });
});

// The expanded row of the lists (§6.2 of the design), as drawn: the
// withRowDetails of the upstream in the tbody of a StripedTable, after two rows
// (an odd position, counted as in :nth-child) or after one (an even position).
const Details = withRowDetails<Model>('task', 2)(() => <span>Details</span>);

const renderExpandedRow = (rowsBefore: number) => {
  const {render} = rendererWith({});
  render(
    <StripedTable>
      <TableBody>
        {Array.from({length: rowsBefore}, (_, index) => (
          <TableRow key={index}>
            <TableData>{`Row ${index + 1}`}</TableData>
          </TableRow>
        ))}
        <Details
          detailsExpanded
          entity={{id: 't1'} as unknown as Model}
          links={false}
        />
      </TableBody>
    </StripedTable>,
  );
  return screen.getByText('Details').closest('tr') as HTMLElement;
};

describe('the expanded row of the lists', () => {
  test('the expanded row asks for the surface of the theme, still and under the mouse, with the white of the upstream as the reserve', () => {
    const row = renderExpandedRow(2);
    inDarkScheme(() => {
      expect(paint(row)).toMatch(/^var\(--sur-surface,\s*#fff\)$/);
      expect(paint(row, true)).toMatch(/^var\(--sur-surface,\s*#fff\)$/);
    });
    // in the light scheme, the surface is the white of the upstream: the value
    // that the cascade of the theme gives to the root, where the scheme is, of
    // all the rules of the light scheme
    expect(document.documentElement).toHaveAttribute(
      'data-mantine-color-scheme',
      'light',
    );
    expect(
      winningValue(theme, document.documentElement, '--sur-surface', {
        hover: false,
      }),
    ).toBe('#ffffff');
  });

  test('in the dark scheme, an expanded row in an even position stays on the dark stripe of the theme', () => {
    const row = renderExpandedRow(1);
    inDarkScheme(() => {
      expect(paint(row)).toBe('rgba(125,151,255,.05)');
      expect(paint(row, true)).toBe('rgba(125,151,255,.05)');
    });
  });

  test('in the light scheme, an expanded row in an even position stays on the light stripe of the theme', () => {
    const row = renderExpandedRow(1);
    expect(document.documentElement).toHaveAttribute(
      'data-mantine-color-scheme',
      'light',
    );
    expect(paint(row)).toBe('#edf1f8');
  });
});

// The footer of the lists (§6.2 of the design), as drawn: a StripedTable with a
// row in the tbody and, after it, a TableFooter with one row. In the lists, it is
// the line of the bulk actions; the line of the pagination below the table is
// another element.
const renderFooter = () => {
  const {render} = rendererWith({});
  render(
    <StripedTable>
      <TableBody>
        <TableRow>
          <TableData>Row 1</TableData>
        </TableRow>
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableData>Footer</TableData>
        </TableRow>
      </TableFooter>
    </StripedTable>,
  );
  const text = screen.getByText('Footer');
  return {
    row: text.closest('tr') as HTMLElement,
    cell: text.closest('td') as HTMLElement,
  };
};

describe('the footer of the lists', () => {
  test('in the dark scheme, the footer of a list as drawn takes the surface, and its cells the border of the theme', () => {
    const {row, cell} = renderFooter();
    inDarkScheme(() => {
      expect(paint(row)).toBe('var(--sur-surface)');
      expect(
        winningValue([...theme, ...styledRules()], cell, 'border-bottom', {
          hover: false,
        }),
      ).toBe('1px solid var(--sur-border)');
    });
  });

  test('in the light scheme, the footer gets nothing from the theme', () => {
    const {row, cell} = renderFooter();
    expect(document.documentElement).toHaveAttribute(
      'data-mantine-color-scheme',
      'light',
    );
    for (const prop of ['background', 'background-color']) {
      expect(winningValue(theme, row, prop, {hover: false}), prop).toBe(
        undefined,
      );
    }
    expect(winningValue(theme, cell, 'border-bottom', {hover: false})).toBe(
      undefined,
    );
  });

  test('every rule of the theme for the footer starts with the dark scheme and has no !important', () => {
    const rules = theme.filter(rule => rule.selector.includes('tfoot'));
    expect(rules).toHaveLength(2);
    for (const rule of rules) {
      for (const item of selectorItems(rule.selector)) {
        expect(
          item.startsWith("[data-mantine-color-scheme='dark'] "),
          item,
        ).toBe(true);
      }
      for (const declaration of rule.declarations) {
        expect(declaration.value, declaration.prop).not.toMatch(/!important/i);
      }
    }
  });

  test('the rules of the theme for the footer are at the top of the sheet, outside any at-rule', () => {
    // cssRules drops the at-rule around a rule: inside a @media
    // (prefers-color-scheme: dark), which follows the scheme of the system and
    // not the one of the GSA, the rules would pass the tests above. The text
    // of the theme is read brace by brace, and each rule for the footer opens
    // at depth 0.
    const text = fs
      .readFileSync(
        path.join(process.cwd(), 'public/suricatoos-theme.css'),
        'utf8',
      )
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const depths: number[] = [];
    let depth = 0;
    let prelude = '';
    for (const c of text) {
      if (c === '{') {
        if (prelude.includes('tfoot')) {
          depths.push(depth);
        }
        depth++;
        prelude = '';
      } else if (c === '}') {
        depth--;
        prelude = '';
      } else {
        prelude += c;
      }
    }
    expect(depths).toEqual([0, 0]);
  });
});
