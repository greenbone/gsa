/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

// The lists of the Suricatoos (§6.2 of the design): the title of the section
// without the big icon, the line of the filter hidden by the theme, and the
// frame of the empty list.

import {describe, expect, test} from '@gsa/testing';
import fs from 'node:fs';
import path from 'node:path';
import CollectionCounts from 'gmp/collection/collection-counts';
import Filter from 'gmp/models/filter';
import Role from 'gmp/models/role';
import {createSession} from 'gmp/testing';
import {TaskIcon} from 'web/components/icon';
import SectionHeader from 'web/components/section/Header';
import RoleTable from 'web/pages/roles/RoleTable';
import {rendererWith, screen, within} from 'web/testing';
import {cssRules, winningValue} from 'web/testing/suricatoosCss';

const theme = cssRules(
  fs.readFileSync(
    path.join(process.cwd(), 'public/suricatoos-theme.css'),
    'utf8',
  ),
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
  const styledRules = () =>
    cssRules(
      [...document.head.querySelectorAll('style')]
        .map(style => style.textContent ?? '')
        .join('\n'),
    );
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
      filter={Filter.fromString('name=x')}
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
