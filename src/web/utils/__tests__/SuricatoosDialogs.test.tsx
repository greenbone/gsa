/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The fixed dialog of the F3 (§6.2 of the design): at the top, without the handle
// to drag it nor the resize, the xl size of Mantine by default (also in the dialogs to
// create and edit), and the focus on its body on opening; and, from the F7, the
// focus back on the button that opened the first dialog when the last one closes,
// and the time field that opens by the clock. The getComputedStyle of
// jsdom gives back the values of the styled CSS, without resolving var().

/// <reference types="node" />

import {useState} from 'react';
import {describe, expect, test, testing} from '@gsa/testing';
import {
  act,
  changeInputValue,
  fireEvent,
  openSelectElement,
  rendererWith,
  screen,
  wait,
  waitFor,
} from 'web/testing';
import {TimePicker} from '@greenbone/ui-lib';
import i18next from 'i18next';
import fs from 'node:fs';
import path from 'node:path';
import Response from 'gmp/http/response';
import date from 'gmp/models/date';
import Setting from 'gmp/models/setting';
import {createSession} from 'gmp/testing';
import Dialog from 'web/components/dialog/Dialog';
import SaveDialog from 'web/components/dialog/SaveDialog';
import Button from 'web/components/form/Button';
import DatePicker from 'web/components/form/DatePicker';
import Select from 'web/components/form/Select';
import {EditIcon} from 'web/components/icon';
import IconMenu from 'web/components/menu/IconMenu';
import MenuEntry from 'web/components/menu/MenuEntry';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';
import ScheduleComponent from 'web/pages/schedules/ScheduleComponent';
import TargetComponent from 'web/pages/targets/TargetComponent';
import {
  cssRules,
  selectorItems,
  specificity,
  stronger,
  winningValue,
} from 'web/testing/suricatoos-css';

type TestUserEvent = ReturnType<
  ReturnType<typeof rendererWith>['render']
>['userEvent'];

interface MenuPageProps {
  delay?: number;
  fail?: boolean;
  inToolbar?: boolean;
  label?: string;
  onNew?: () => void;
  onOther?: (value: string, name?: string) => void;
}

const styledRules = () =>
  cssRules(
    [...document.head.querySelectorAll('style')]
      .map(style => style.textContent ?? '')
      .join('\n'),
  );

const styledValue = (element: Element, prop: string) =>
  winningValue(styledRules(), element, prop, {hover: false});

const renderDialog = (width?: string) => {
  const {render} = rendererWith({});
  render(<Dialog title="New Target" width={width} />);
  return {
    content: document.querySelector('.mantine-Modal-content') as HTMLElement,
    root: document.querySelector('.mantine-Modal-root') as HTMLElement,
  };
};

describe('the fixed dialog', () => {
  test('the dialog is fixed at the top, and grows downwards', () => {
    // not centered (§6.2 of the design): a content that grows, as a table that
    // arrives or a field that appears, does not move the header nor the field
    // in use
    const {root} = renderDialog();
    expect(root).not.toHaveAttribute('data-centered');
    expect(root.style.getPropertyValue('--modal-y-offset')).toBe('5dvh');
  });

  test('the title of the dialog is its text, not a handle to drag', () => {
    renderDialog();
    expect(document.querySelector('.dialog-title-button')).toBeNull();
    expect(screen.queryByRole('button', {name: 'New Target'})).toBeNull();
    expect(document.querySelector('.mantine-Modal-title')).toHaveTextContent(
      'New Target',
    );
  });

  test('a drag on the title does not move the dialog', () => {
    const {root} = renderDialog();
    const before = getComputedStyle(root).left;
    fireEvent.mouseDown(screen.getByText('New Target'), {
      clientX: 10,
      clientY: 10,
    });
    fireEvent.mouseMove(root, {clientX: 210, clientY: 10});
    fireEvent.mouseUp(root);
    expect(getComputedStyle(root).left).toBe(before);
  });

  test('the content of the dialog is not resizable', () => {
    const {content} = renderDialog();
    expect(styledValue(content, 'resize')).toBeUndefined();
    expect(getComputedStyle(content).resize).toBe('none');
  });

  test('the dialog does not touch the cursor of the page', () => {
    const cursor = document.body.style.cursor;
    document.body.style.cursor = 'wait';
    try {
      renderDialog();
      expect(document.body.style.cursor).toBe('wait');
    } finally {
      document.body.style.cursor = cursor;
    }
  });

  test('the default width is the xl size of Mantine', () => {
    const {content} = renderDialog();
    expect(styledValue(content, 'width')).toBe('var(--modal-size-xl)');
  });

  test('a dialog to create or edit takes the xl size too', () => {
    const {render} = rendererWith({capabilities: true});
    render(
      <SaveDialog title="New Task">
        <div>x</div>
      </SaveDialog>,
    );
    const content = document.querySelector(
      '.mantine-Modal-content',
    ) as HTMLElement;
    expect(styledValue(content, 'width')).toBe('var(--modal-size-xl)');
  });

  test('on opening, the focus goes to the body of the dialog', async () => {
    const {render} = rendererWith({});
    render(
      <Dialog title="New Target">
        <input aria-label="Name" />
      </Dialog>,
    );
    await wait();
    const focused = document.activeElement as HTMLElement;
    const field = screen.getByRole('textbox', {name: 'Name'});
    expect(focused).toHaveAttribute('data-autofocus');
    expect(focused.closest('.mantine-Modal-body')).not.toBeNull();
    expect(focused).not.toHaveClass('mantine-Modal-close');
    // the body holds the content, is not a field and is not a stop of the Tab
    expect(focused).toContainElement(field);
    expect(focused).not.toBe(field);
    expect(focused).toHaveAttribute('tabindex', '-1');
  });

  test('an Enter right after opening does not close the dialog', async () => {
    // the reason of the focus on the body: on the X, the Enter would close it
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(<Dialog title="New Target" onClose={onClose} />);
    await wait();
    await userEvent.keyboard('{Enter}');
    expect(onClose).not.toHaveBeenCalled();
  });

  // guards: they pass before and after the change
  test.each(['800px', 'auto'])(
    'a dialog with a width of its own keeps it (%s)',
    width => {
      const {content} = renderDialog(width);
      expect(getComputedStyle(content).width).toBe(width);
    },
  );

  test.each(['800px', 'auto'])(
    'a dialog to create or edit with a width of its own keeps it (%s)',
    width => {
      const {render} = rendererWith({capabilities: true});
      render(
        <SaveDialog title="New Task" width={width}>
          <div>x</div>
        </SaveDialog>,
      );
      const content = document.querySelector(
        '.mantine-Modal-content',
      ) as HTMLElement;
      expect(getComputedStyle(content).width).toBe(width);
    },
  );

  test('the size of the Modal is auto, so that the width of the content holds', () => {
    // with a size of Mantine (xl), the flex-basis of the content would win over
    // its width, and every dialog would take that size
    const {root} = renderDialog();
    expect(root.style.getPropertyValue('--modal-size')).toBe(
      'var(--modal-size-auto)',
    );
  });

  test('the dialog stays above the page', () => {
    // without the position, the z-index does not hold
    const {root} = renderDialog();
    const style = getComputedStyle(root);
    expect(style.position).toBe('relative');
    expect(style.zIndex).toBe('201');
  });

  test('the size of the dialog keeps its bounds', () => {
    const {content} = renderDialog();
    expect(styledValue(content, 'min-height')).toBe('250px');
    expect(styledValue(content, 'max-height')).toBe('90vh');
    expect(styledValue(content, 'min-width')).toBe('500px');
  });

  test('stacked dialogs: only the top one darkens the page', async () => {
    const {render} = rendererWith({});
    render(
      <Dialog title="Outer">
        <Dialog title="Inner" />
      </Dialog>,
    );
    await wait();
    const overlays = [
      ...document.querySelectorAll('.mantine-Modal-overlay'),
    ] as HTMLElement[];
    expect(overlays.map(overlay => overlay.style.backgroundColor)).toEqual([
      'transparent',
      'rgba(0, 0, 0, 0.6)',
    ]);
  });
});

describe('the Esc of the dialogs', () => {
  // The Esc asks to close (onClose); the component that draws the dialog unmounts
  // it. Only the dialog on top, the last one mounted, closes on Esc (§6.2 of the
  // design).

  test('an Esc on a dialog drawn inside another closes only the one on top', async () => {
    // the inner is drawn together with the outer
    const outer = testing.fn();
    const inner = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="Outer" onClose={outer}>
        <Dialog title="Inner" onClose={inner} />
      </Dialog>,
    );
    await wait();
    await userEvent.keyboard('{Escape}');
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  test('a dialog opened by a click from inside another: the first Esc closes it, the next the one below', async () => {
    // the inner opens later, by a click; its state lives in a component inside
    // the body of the outer, which is not drawn again when the inner opens or
    // closes: only the warning of the stack tells the outer
    const outer = testing.fn();
    const Opener = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          {open && <Dialog title="Inner" onClose={() => setOpen(false)} />}
        </>
      );
    };
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="Outer" onClose={outer}>
        <Opener />
      </Dialog>,
    );
    await wait();
    await userEvent.click(screen.getByRole('button', {name: 'Open'}));
    await wait();
    expect(screen.getByText('Inner')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(screen.queryByText('Inner')).not.toBeInTheDocument();
    expect(outer).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(outer).toHaveBeenCalledTimes(1);
  });

  test('with three dialogs, each Esc closes the one on top', async () => {
    // the inner ones are drawn together with the outer; each onClose writes the
    // name of its dialog in closed, and turns off the state that shows it
    const closed: string[] = [];
    const Three = () => {
      const [outerOpen, setOuterOpen] = useState(true);
      const [middleOpen, setMiddleOpen] = useState(true);
      const [innerOpen, setInnerOpen] = useState(true);
      const close = (name: string, hide: () => void) => () => {
        closed.push(name);
        hide();
      };
      if (!outerOpen) {
        return null;
      }
      return (
        <Dialog
          title="Outer"
          onClose={close('outer', () => setOuterOpen(false))}
        >
          {middleOpen && (
            <Dialog
              title="Middle"
              onClose={close('middle', () => setMiddleOpen(false))}
            >
              {innerOpen && (
                <Dialog
                  title="Inner"
                  onClose={close('inner', () => setInnerOpen(false))}
                />
              )}
            </Dialog>
          )}
        </Dialog>
      );
    };
    // the titles of the dialogs whose background is the dark one
    const darkened = () =>
      [...document.querySelectorAll<HTMLElement>('.mantine-Modal-root')]
        .filter(
          root =>
            root.querySelector<HTMLElement>('.mantine-Modal-overlay')?.style
              .backgroundColor === 'rgba(0, 0, 0, 0.6)',
        )
        .map(root => root.querySelector('.mantine-Modal-title')?.textContent);
    const {render} = rendererWith({});
    const {userEvent} = render(<Three />);
    await wait();
    expect(darkened()).toEqual(['Inner']);
    // checked after EACH Esc: today one Esc already closes the three, and the
    // final closed could come out the same, as the order of the listeners
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(closed).toEqual(['inner']);
    expect(darkened()).toEqual(['Middle']);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(closed).toEqual(['inner', 'middle']);
    expect(darkened()).toEqual(['Outer']);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(closed).toEqual(['inner', 'middle', 'outer']);
  });

  // guard: passes before and after the change; it fails with a stack that, when
  // a dialog leaves the screen, takes out the last one instead of it
  test('a dialog that leaves below the top does not take the Esc of the top', async () => {
    const first = testing.fn();
    const second = testing.fn();
    const Siblings = () => {
      const [firstOpen, setFirstOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setFirstOpen(false)}>
            Remove the first
          </button>
          {firstOpen && <Dialog title="First" onClose={first} />}
          <Dialog title="Second" onClose={second} />
        </>
      );
    };
    const {render} = rendererWith({});
    const {userEvent} = render(<Siblings />);
    await wait();
    await userEvent.click(
      screen.getByRole('button', {name: 'Remove the first'}),
    );
    await wait();
    expect(screen.queryByText('First')).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  // guard: passes before and after the change
  test('an Esc on an open list inside the dialog closes only the list', async () => {
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Target" onClose={onClose}>
        <Select
          items={[
            {label: 'Linux', value: 'linux'},
            {label: 'Windows', value: 'windows'},
          ]}
          name="os"
          value="linux"
        />
      </Dialog>,
    );
    await wait();
    const select = screen.getSelectElement();
    await openSelectElement(select);
    // the list is open: data-expanded is the state of Mantine that also puts the
    // mark that the Esc of the dialog respects; the items are counted by the query
    // of the GSA (ByRole does not see the options of Mantine in jsdom, and the
    // items stay in the DOM after the list closes)
    expect(select).toHaveAttribute('data-expanded', 'true');
    expect(screen.getSelectItemElements().length).toBeGreaterThan(0);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(select).not.toHaveAttribute('data-expanded');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('when the dialog on top closes, the focus goes back to the body of the one below', async () => {
    // the inner opens by a click from inside the outer, as in the app; after the
    // Esc, the Tab must stay in the outer, and not go to the page behind it
    const Opener = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          {open && <Dialog title="Inner" onClose={() => setOpen(false)} />}
        </>
      );
    };
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="Outer">
        <Opener />
      </Dialog>,
    );
    await wait();
    await userEvent.click(screen.getByRole('button', {name: 'Open'}));
    await wait();
    await userEvent.keyboard('{Escape}');
    await wait();
    const focused = document.activeElement as HTMLElement;
    expect(focused).toHaveAttribute('data-autofocus');
    expect(
      focused
        .closest('.mantine-Modal-content')
        ?.querySelector('.mantine-Modal-title'),
    ).toHaveTextContent('Outer');
  });

  // guard: passes before and after the change; it fails with a stack that keeps a
  // dialog that left from the middle (by the position it had, or only when it
  // was on top)
  test('a dialog that leaves from the middle: the top keeps the Esc, and the one below gets it back', async () => {
    const closed: string[] = [];
    type Name = 'first' | 'second' | 'third';
    const Three = () => {
      const [open, setOpen] = useState({
        first: true,
        second: true,
        third: true,
      });
      const hide = (name: Name) => () => {
        closed.push(name);
        setOpen(current => ({...current, [name]: false}));
      };
      return (
        <>
          <button
            type="button"
            onClick={() => setOpen(current => ({...current, second: false}))}
          >
            Remove the second
          </button>
          {open.first && <Dialog title="First" onClose={hide('first')} />}
          {open.second && <Dialog title="Second" onClose={hide('second')} />}
          {open.third && <Dialog title="Third" onClose={hide('third')} />}
        </>
      );
    };
    const {render} = rendererWith({});
    const {userEvent} = render(<Three />);
    await wait();
    await userEvent.click(
      screen.getByRole('button', {name: 'Remove the second'}),
    );
    await wait();
    expect(screen.queryByText('Second')).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(closed).toEqual(['third']);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(closed).toEqual(['third', 'first']);
  });

  // guard: passes before and after the change; the test of the upstream does the
  // same with fireEvent on the dialog, and this one goes through userEvent, with
  // the focus on the body, and counts the calls
  test('a dialog alone still closes on Esc', async () => {
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(<Dialog title="New Target" onClose={onClose} />);
    await wait();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the X of the dialog', () => {
  test('the X of the dialog is named Close, with no tooltip nor text', async () => {
    const {render} = rendererWith({});
    render(<Dialog title="New Target" />);
    await wait();
    const x = screen.getDialogXButton();
    // in the tests, the _ gives back the key itself
    expect(x).toHaveAttribute('aria-label', 'Close');
    expect(x).toHaveAccessibleName('Close');
    expect(x).not.toHaveAttribute('title');
    expect(x.textContent).toBe('');
  });

  test('in pt-BR, the X is named Fechar', async () => {
    // the catalog of truth: a Close written by hand would fail here
    const catalog = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'public/locales/gsa-pt_BR.json'),
        'utf8',
      ),
    ) as Record<string, string>;
    i18next.addResourceBundle('pt_BR', 'gsa', catalog, true, true);
    try {
      await i18next.changeLanguage('pt_BR');
      const {render} = rendererWith({});
      render(<Dialog title="New Target" />);
      await wait();
      expect(screen.getDialogXButton()).toHaveAttribute('aria-label', 'Fechar');
    } finally {
      i18next.removeResourceBundle('pt_BR', 'gsa');
      await i18next.changeLanguage('en');
    }
  });
});

describe('the Esc in the flow of the new target', () => {
  // The real flow of the design: the New target, and the new credential opened
  // from inside it. The TargetComponent draws the two dialogs as siblings, each
  // with its own state; the gmp is the one of the test of the upstream.
  const createGmp = () => ({
    settings: {enableGreenboneSensor: true, enableKrb5: false},
    session: createSession(),
    user: {
      currentSettings: testing.fn().mockResolvedValue(
        new Response({
          detailsexportfilename: new Setting({
            _id: 'a6ac88c5-729c-41ba-ac0a-deea4a3441f2',
            name: 'Details Export File Name',
            value: '%T-%U',
          }),
        }),
      ),
    },
    credentials: {getAll: testing.fn().mockResolvedValue(new Response([]))},
    portlists: {getAll: testing.fn().mockResolvedValue(new Response([]))},
  });

  const titles = () =>
    [...document.querySelectorAll('.mantine-Modal-title')].map(
      title => title.textContent,
    );

  test('an Esc on the new credential closes only it; the New target keeps the name and the focus', async () => {
    const {render} = rendererWith({gmp: createGmp(), capabilities: true});
    const {userEvent} = render(
      <TargetComponent>
        {({create}) => <Button data-testid="button" onClick={() => create()} />}
      </TargetComponent>,
    );
    fireEvent.click(screen.getByTestId('button'));
    await wait();
    const [targetTitle] = titles();
    changeInputValue(screen.getByName('name'), 'Servers of the lab');
    fireEvent.click(screen.getByTestId('new-icon-ssh'));
    await wait();
    expect(titles()).toHaveLength(2);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(titles()).toEqual([targetTitle]);
    expect(screen.getByName('name')).toHaveValue('Servers of the lab');
    expect(
      (document.activeElement as HTMLElement).closest('.mantine-Modal-content'),
    ).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(titles()).toEqual([]);
  });
});

describe('the Esc with the calendar open', () => {
  // The F5 (§6.2 of the design): while the calendar of a date field is open,
  // the field carries the mark that the Esc of the dialog respects, so the
  // first Esc closes only the calendar, and the next one the dialog. The
  // calendar leaves the page some 165 ms after it closes (the transition of
  // the popover), so its leaving is awaited with waitFor.
  const MARK = 'data-mantine-stop-propagation';

  const calendar = () => document.querySelector('[data-dates-dropdown]');

  test('an Esc with the calendar open closes only the calendar, and the next closes the dialog', async () => {
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Schedule" onClose={onClose}>
        <DatePicker
          minDate={false}
          name="startDate"
          value={date('2026-12-03')}
        />
      </Dialog>,
    );
    await wait();
    const field = screen.getByTestId('datepicker-input');
    await userEvent.click(field);
    await waitFor(() => expect(calendar()).not.toBeNull());
    expect(field).toHaveAttribute(MARK, 'true');
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(field).not.toHaveAttribute(MARK);
    await waitFor(() => expect(calendar()).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a second Esc right after the first closes the dialog', async () => {
    // the mark leaves when the calendar closes, and not at the end of the
    // transition: a quick second Esc is not swallowed. The calendar still on
    // the page keeps the second Esc inside the transition, some 150 ms: a
    // machine that stalls longer turns the test red, never green
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Schedule" onClose={onClose}>
        <DatePicker
          minDate={false}
          name="startDate"
          value={date('2026-12-03')}
        />
      </Dialog>,
    );
    await wait();
    await userEvent.click(screen.getByTestId('datepicker-input'));
    await waitFor(() => expect(calendar()).not.toBeNull());
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).not.toHaveBeenCalled();
    expect(calendar()).toBeNull();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('in the New Schedule, an Esc on the open calendar keeps the dialog and the name', async () => {
    // The real flow: the ScheduleComponent draws the New Schedule and
    // unmounts it when it closes, so a dialog closed by the first Esc takes
    // the name with it. The currentSettings answers with a Response, like the
    // one of the flow of the new target: with the {} of the test of the
    // upstream, a wait after opening the dialog does not come back
    const gmp = {
      session: createSession({timezone: 'UTC'}),
      user: {
        currentSettings: testing.fn().mockResolvedValue(
          new Response({
            detailsexportfilename: new Setting({
              _id: 'a6ac88c5-729c-41ba-ac0a-deea4a3441f2',
              name: 'Details Export File Name',
              value: '%T-%U',
            }),
          }),
        ),
      },
    };
    const titles = () =>
      [...document.querySelectorAll('.mantine-Modal-title')].map(
        title => title.textContent,
      );
    const {render} = rendererWith({gmp, capabilities: true});
    const {userEvent} = render(
      <ScheduleComponent>
        {({create}) => <Button data-testid="button" onClick={() => create()} />}
      </ScheduleComponent>,
    );
    fireEvent.click(screen.getByTestId('button'));
    await wait();
    expect(titles()).toEqual(['New Schedule']);
    changeInputValue(screen.getByName('name'), 'Nightly backup');
    const startDate = screen.getByLabelText('Start Date');
    await userEvent.click(startDate);
    await waitFor(() => expect(calendar()).not.toBeNull());
    expect(startDate).toHaveAttribute(MARK, 'true');
    expect(screen.getByLabelText('End Date')).not.toHaveAttribute(MARK);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(titles()).toEqual(['New Schedule']);
    expect(screen.getByName('name')).toHaveValue('Nightly backup');
    await waitFor(() => expect(calendar()).toBeNull());
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(titles()).toEqual([]);
  });

  test('with the calendar open in the dialog on top, each Esc closes one thing', async () => {
    // the inner opens later, by a click, and has its own state, like the
    // Opener of the Esc of the dialogs; the outer is the onClose of the Outer
    const outer = testing.fn();
    const Opener = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          {open && (
            <Dialog title="Inner" onClose={() => setOpen(false)}>
              <DatePicker
                minDate={false}
                name="startDate"
                value={date('2026-12-03')}
              />
            </Dialog>
          )}
        </>
      );
    };
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="Outer" onClose={outer}>
        <Opener />
      </Dialog>,
    );
    await wait();
    await userEvent.click(screen.getByRole('button', {name: 'Open'}));
    await wait();
    await userEvent.click(screen.getByTestId('datepicker-input'));
    await waitFor(() => expect(calendar()).not.toBeNull());
    await userEvent.keyboard('{Escape}');
    await wait();
    await waitFor(() => expect(calendar()).toBeNull());
    expect(screen.getByText('Inner')).toBeInTheDocument();
    expect(outer).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(screen.queryByText('Inner')).not.toBeInTheDocument();
    expect(outer).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(outer).toHaveBeenCalledTimes(1);
  });

  test('after a day is chosen, the Esc closes the dialog', async () => {
    // a guard: it passes before the F5 and fails with a mark that follows the
    // focus instead of the calendar, because the focus stays in the field
    const onClose = testing.fn();
    const onChange = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Schedule" onClose={onClose}>
        <DatePicker
          minDate={false}
          name="startDate"
          value={date('2026-12-03')}
          onChange={onChange}
        />
      </Dialog>,
    );
    await wait();
    const field = screen.getByTestId('datepicker-input');
    await userEvent.click(field);
    await waitFor(() => expect(calendar()).not.toBeNull());
    const day15 = [
      ...document.querySelectorAll<HTMLElement>('.mantine-DateInput-day'),
    ].find(
      day =>
        !day.hasAttribute('data-outside') &&
        !day.hasAttribute('data-disabled') &&
        day.textContent === '15',
    );
    expect(day15).toBeDefined();
    await userEvent.click(day15 as HTMLElement);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].format('YYYY-MM-DD')).toBe('2026-12-15');
    await waitFor(() => expect(calendar()).toBeNull());
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a calendar opened by the Tab: the first Esc closes only it, the next the dialog', async () => {
    // the way of the keyboard: the Tab gives the focus to the field, and the
    // calendar opens without a click; a mark tied to the click misses it
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Schedule" onClose={onClose}>
        <button type="button">Before</button>
        <DatePicker
          minDate={false}
          name="startDate"
          value={date('2026-12-03')}
        />
      </Dialog>,
    );
    await wait();
    await userEvent.click(screen.getByRole('button', {name: 'Before'}));
    await userEvent.tab();
    const field = screen.getByTestId('datepicker-input');
    expect(document.activeElement).toBe(field);
    await waitFor(() => expect(calendar()).not.toBeNull());
    expect(field).toHaveAttribute(MARK, 'true');
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(calendar()).toBeNull());
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('after an Esc, typing reopens the calendar, and the next Esc closes only it', async () => {
    // typing reopens the calendar with the focus already in the field: a mark
    // tied to the focus or to the click misses it
    const onClose = testing.fn();
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Schedule" onClose={onClose}>
        <DatePicker
          minDate={false}
          name="startDate"
          value={date('2026-12-03')}
        />
      </Dialog>,
    );
    await wait();
    const field = screen.getByTestId('datepicker-input');
    await userEvent.click(field);
    await waitFor(() => expect(calendar()).not.toBeNull());
    await userEvent.keyboard('{Escape}');
    await wait();
    await waitFor(() => expect(calendar()).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard('1');
    await waitFor(() => expect(calendar()).not.toBeNull());
    expect(field).toHaveAttribute(MARK, 'true');
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(calendar()).toBeNull());
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('closing the calendar without a day chosen keeps the month it shows', async () => {
    // the mark makes the field render again when the calendar opens and
    // closes; with a new Date at each render, the calendar went back to the
    // month of the value (§6.2 of the design)
    const {render} = rendererWith({});
    const {userEvent} = render(
      <Dialog title="New Schedule" onClose={testing.fn()}>
        <DatePicker
          minDate={false}
          name="startDate"
          value={date('2026-12-03')}
        />
      </Dialog>,
    );
    await wait();
    const field = screen.getByTestId('datepicker-input');
    const month = () =>
      document.querySelector('.mantine-DateInput-calendarHeaderLevel')
        ?.textContent;
    await userEvent.click(field);
    await waitFor(() => expect(calendar()).not.toBeNull());
    expect(month()).toBe('December 2026');
    await userEvent.click(
      document.querySelector(
        '.mantine-DateInput-calendarHeaderControl[data-direction="next"]',
      ) as HTMLElement,
    );
    await wait();
    expect(month()).toBe('January 2027');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(calendar()).toBeNull());
    await userEvent.click(field);
    await waitFor(() => expect(calendar()).not.toBeNull());
    expect(month()).toBe('January 2027');
  });
});

// A page with a field outside the menu and a menu with an icon of two entries:
// "New Task" opens a dialog (at once, after a delay, or never, as a request
// that fails), and "Other" opens nothing, as the periods of the performance
// page. With inToolbar, the menu is in the toolbar of a list, with its label.
const MenuPage = ({
  delay,
  fail = false,
  inToolbar = false,
  label,
  onNew,
  onOther,
}: MenuPageProps) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // the period that "Other" chose: the page redraws around the button of the
  // menu, as the performance page does when a period is chosen
  const [period, setPeriod] = useState<string>();
  const handleNew = () => {
    onNew?.();
    if (fail) {
      return;
    }
    if (delay === undefined) {
      setIsDialogOpen(true);
    } else {
      window.setTimeout(() => setIsDialogOpen(true), delay);
    }
  };
  const menu = (
    <IconMenu icon={<span>Icon</span>} label={label} title="Task Menu">
      <MenuEntry title="New Task" onClick={handleNew} />
      <MenuEntry<string>
        name="duration"
        title="Other"
        value="day"
        onClick={(value, name) => {
          setPeriod(value);
          onOther?.(value, name);
        }}
      />
    </IconMenu>
  );
  return (
    <>
      <input aria-label="Filter" />
      {period && <span>Period: {period}</span>}
      {inToolbar ? (
        <SurToolbarContext.Provider value={true}>
          {menu}
        </SurToolbarContext.Provider>
      ) : (
        menu
      )}
      {isDialogOpen && (
        <Dialog title="New Task" onClose={() => setIsDialogOpen(false)}>
          <input aria-label="Name" />
        </Dialog>
      )}
    </>
  );
};

describe('the menus with an icon', () => {
  // The menu with an icon (§6.2 of the design): the Enter and the Space on an
  // item click the item, and not its entry, where the action is, and the item
  // passes the click on to the entry, once. Choosing an item puts the focus on
  // the button of the menu, and a dialog that the action opens takes it when
  // it appears; the menu no longer gives the focus back on its own: the Esc
  // does, and a click outside leaves the focus where the click put it.
  const renderMenuPage = (props: MenuPageProps = {}) => {
    const onNew = testing.fn();
    const onOther = testing.fn();
    const {render} = rendererWith({});
    const result = render(
      <MenuPage onNew={onNew} onOther={onOther} {...props} />,
    );
    return {...result, onNew, onOther};
  };
  const menuButton = () => screen.getByTitle('Task Menu');
  // Mantine draws the list of the menu in an animation frame: the tests wait
  // for its items, and not for a turn of the clock
  const itemsOfTheMenu = () => screen.findAllByRole('menuitem', {hidden: true});
  const openByKeyboard = async (userEvent: TestUserEvent) => {
    menuButton().focus();
    await userEvent.keyboard('{Enter}');
    await itemsOfTheMenu();
    await userEvent.keyboard('{ArrowDown}');
    await wait();
  };
  const openByMouse = async (userEvent: TestUserEvent) => {
    await userEvent.click(menuButton());
    await itemsOfTheMenu();
  };
  const focusInDialog = () =>
    document.activeElement?.closest('[role="dialog"]') ?? null;

  test('the Enter on an item runs what its click runs', async () => {
    const {userEvent, onNew} = renderMenuPage();
    await openByKeyboard(userEvent);
    await userEvent.keyboard('{Enter}');
    await wait(300);
    expect(onNew).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('the Space on an item runs what its click runs', async () => {
    const {userEvent, onNew} = renderMenuPage();
    await openByKeyboard(userEvent);
    await userEvent.keyboard(' ');
    await wait(300);
    expect(onNew).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('a click on the border of the item runs its action once', async () => {
    const {userEvent, onNew} = renderMenuPage();
    await openByMouse(userEvent);
    // the item itself, and not its entry, as the click that the Enter makes
    fireEvent.click(screen.getAllByRole('menuitem', {hidden: true})[0]);
    await wait();
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  test('the Enter on an item passes the value and name of its entry', async () => {
    const {userEvent, onOther} = renderMenuPage();
    await openByKeyboard(userEvent);
    await userEvent.keyboard('{ArrowDown}');
    await wait();
    await userEvent.keyboard('{Enter}');
    await wait(60);
    expect(onOther).toHaveBeenCalledTimes(1);
    expect(onOther).toHaveBeenCalledWith('day', 'duration');
  });

  // guard: passes before and after the change
  test('a click on the entry runs its action once', async () => {
    const {userEvent, onNew} = renderMenuPage();
    await openByMouse(userEvent);
    await userEvent.click(screen.getByText('New Task'));
    await wait();
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  test('after the item opens a dialog, the focus stays in it', () => {
    // with the fake clock: with the real clock, the order between the return
    // of the focus of Mantine (10 ms after the menu closes) and the focus that
    // the dialog takes depends on how long jsdom takes to draw the dialog, and
    // the test passes or fails by it; with the fake clock, the timers fire in
    // the order they were set, as in the browser (§6.2 of the design)
    testing.useFakeTimers();
    try {
      renderMenuPage();
      const button = menuButton();
      button.focus();
      fireEvent.click(button);
      act(() => {
        testing.advanceTimersByTime(200);
      });
      fireEvent.click(screen.getByText('New Task'));
      act(() => {
        testing.advanceTimersByTime(1000);
      });
      expect(focusInDialog()).not.toBeNull();
    } finally {
      testing.useRealTimers();
    }
  });

  // guard: passes before and after the change
  test('after an item that opens no dialog, the focus is on the button', async () => {
    const {userEvent, onOther, rerender} = renderMenuPage();
    await openByMouse(userEvent);
    await userEvent.click(screen.getByText('Other'));
    await wait(60);
    expect(onOther).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(menuButton());
    // a request that fails: the action of the item opens nothing
    rerender(<MenuPage fail onNew={testing.fn()} onOther={onOther} />);
    await openByKeyboard(userEvent);
    await userEvent.keyboard('{Enter}');
    await wait(300);
    expect(document.activeElement).toBe(menuButton());
  });

  // guard: passes before and after the change
  test('while the dialog does not open, the focus is on the button, and the dialog takes it when it opens', async () => {
    const {userEvent} = renderMenuPage({delay: 150});
    await openByMouse(userEvent);
    await userEvent.click(screen.getByText('New Task'));
    await wait(60);
    expect(document.activeElement).toBe(menuButton());
    await wait(240);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // the dialog came in at the end of the last wait, and takes the focus by a
    // timer of the next one
    await wait(100);
    expect(focusInDialog()).not.toBeNull();
  });

  // guard: passes before and after the change
  test('in the toolbar of a list, the button with text gets the focus too', async () => {
    const {userEvent} = renderMenuPage({
      fail: true,
      inToolbar: true,
      label: 'New Task',
    });
    const button = document.querySelector('[data-sur-destaque]');
    expect(button).not.toBeNull();
    await openByKeyboard(userEvent);
    await userEvent.keyboard('{Enter}');
    await wait(300);
    expect(document.activeElement).toBe(button);
  });

  // guard: passes before and after the change
  test('the Esc on the open menu gives the focus back to the button', async () => {
    const {userEvent, onNew} = renderMenuPage();
    await openByKeyboard(userEvent);
    await userEvent.keyboard('{Escape}');
    await wait(60);
    expect(document.activeElement).toBe(menuButton());
    expect(onNew).not.toHaveBeenCalled();
  });

  test('a click on a field outside the menu leaves the focus in the field', async () => {
    const {userEvent} = renderMenuPage();
    await openByMouse(userEvent);
    const field = screen.getByLabelText('Filter');
    await userEvent.click(field);
    await wait(60);
    expect(document.activeElement).toBe(field);
  });

  test('after the New Task opened by the menu with an icon closes by the Esc, the focus is on the button of the menu', async () => {
    const {userEvent} = renderMenuPage();
    await openByKeyboard(userEvent);
    await userEvent.keyboard('{Enter}');
    await wait(300);
    expect(focusInDialog()).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(document.activeElement).toBe(menuButton());
  });
});

describe('the focus after the last dialog closes', () => {
  // When the last dialog closes, the focus goes back to the element that had it
  // when the first one opened (§6.2 of the design). The clicks and the keys are
  // of the userEvent: only it puts the focus on the button clicked, as a mouse
  // does.
  const SingleDialogPage = () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        {open && (
          <Dialog title="First" onClose={() => setOpen(false)}>
            <input aria-label="Name" />
          </Dialog>
        )}
      </>
    );
  };

  // "Next" closes the First and opens the Second in the same setState; the two
  // dialogs are siblings, each in its own expression (in a ternary in the same
  // place, React would keep the same Dialog, and the stack would not change)
  const SwapPage = () => {
    const [open, setOpen] = useState<'first' | 'second'>();
    return (
      <>
        <button type="button" onClick={() => setOpen('first')}>
          Open
        </button>
        {open === 'first' && (
          <Dialog title="First" onClose={() => setOpen(undefined)}>
            <button type="button" onClick={() => setOpen('second')}>
              Next
            </button>
          </Dialog>
        )}
        {open === 'second' && (
          <Dialog title="Second" onClose={() => setOpen(undefined)} />
        )}
      </>
    );
  };

  // the inner dialog opens by a click from inside the outer, as in the app
  const InnerOpener = () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open inner
        </button>
        {open && <Dialog title="Inner" onClose={() => setOpen(false)} />}
      </>
    );
  };
  const StackPage = () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open outer
        </button>
        {open && (
          <Dialog title="Outer" onClose={() => setOpen(false)}>
            <InnerOpener />
          </Dialog>
        )}
      </>
    );
  };

  // as the edit of a standard task (TaskComponent.tsx): the action of the row
  // icon opens the dialog and returns a promise, and the DynamicIcon stays
  // disabled while the promise runs, from the commit in which the dialog
  // mounts
  const RowIconPage = () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <EditIcon
          title="Edit"
          onClick={() => {
            setOpen(true);
            return Promise.resolve();
          }}
        />
        {open && <Dialog title="Edit Task" onClose={() => setOpen(false)} />}
      </>
    );
  };

  // the title of the dialog around the element with the focus
  const titleAroundTheFocus = () =>
    (document.activeElement as HTMLElement | null)
      ?.closest('.mantine-Modal-content')
      ?.querySelector('.mantine-Modal-title') ?? null;

  test('after the only dialog closes by the Esc, the focus goes back to the button that opened it', async () => {
    const {render} = rendererWith({});
    const {userEvent} = render(<SingleDialogPage />);
    await userEvent.click(screen.getByRole('button', {name: 'Open'}));
    await wait();
    expect(document.activeElement?.closest('[role="dialog"]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Open'}),
    );
  });

  test('a dialog that closes while another opens: the focus stays in the new one, and goes back to the first button when it closes', async () => {
    const {render} = rendererWith({});
    const {userEvent} = render(<SwapPage />);
    await userEvent.click(screen.getByRole('button', {name: 'Open'}));
    await wait();
    await userEvent.click(screen.getByRole('button', {name: 'Next'}));
    // long enough for a return of the focus on a timer of 10 ms, as the one of
    // the useFocusReturn of Mantine, to come after the trap of the Second
    await wait(100);
    expect(titleAroundTheFocus()).toHaveTextContent('Second');
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: 'Open'}),
    );
  });

  test('with a dialog below, the Esc on the one on top gives the focus to the body of the one below, and the Esc on the last one gives it back to the button that opened the first', async () => {
    const {render} = rendererWith({});
    const {userEvent} = render(<StackPage />);
    await userEvent.click(screen.getByRole('button', {name: 'Open outer'}));
    await wait();
    await userEvent.click(screen.getByRole('button', {name: 'Open inner'}));
    await wait();
    // every place the focus goes through from here on: a return of the focus
    // on the close of the inner would go through a button and then to the trap
    // of the outer, and the final state would not show it
    const targets: EventTarget[] = [];
    const record = (event: FocusEvent) => {
      if (event.target !== null) {
        targets.push(event.target);
      }
    };
    document.addEventListener('focusin', record);
    try {
      await userEvent.keyboard('{Escape}');
      await wait();
      const focused = document.activeElement as HTMLElement;
      expect(focused).toHaveAttribute('data-autofocus');
      expect(titleAroundTheFocus()).toHaveTextContent('Outer');
      expect(targets).toEqual([focused]);
      await userEvent.keyboard('{Escape}');
      await wait();
      expect(document.activeElement).toBe(
        screen.getByRole('button', {name: 'Open outer'}),
      );
    } finally {
      document.removeEventListener('focusin', record);
    }
  });

  test('a row icon disabled while its action runs gets the focus back when the dialog closes by the Esc', async () => {
    // the icon is disabled when the dialog mounts and enabled again before
    // the Esc: the hook keeps it as the element of origin all the same
    const {render} = rendererWith({});
    const {userEvent} = render(<RowIconPage />);
    const icon = screen.getByTitle('Edit');
    await userEvent.click(icon);
    await wait();
    expect(document.activeElement?.closest('[role="dialog"]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(icon).not.toBeDisabled();
    expect(document.activeElement).toBe(icon);
  });
});

describe('the time field opens by the clock', () => {
  // The time field of the ui-lib (§6.2 of the design): the TimeInput of Mantine
  // hides the native button of the browser, and the clock has no action. The
  // theme puts the native button, invisible, under the clock, in the same place,
  // and lets the click pass through the clock to it. The CSS of Mantine is not
  // loaded in jsdom: its rules for the clock and for the native button are read
  // from its style sheets, and come after the ones of the theme, as in the build.
  const theme = cssRules(
    fs.readFileSync(
      path.join(process.cwd(), 'public/suricatoos-theme.css'),
      'utf8',
    ),
  );
  const mantineClock = cssRules(
    fs.readFileSync(
      path.join(process.cwd(), 'node_modules/@mantine/core/styles.css'),
      'utf8',
    ),
  ).filter(rule => rule.selector.includes('m_82577fc2'));
  // the rules of @mantine/dates that hide the native button, from one of its two
  // style sheets: the ui-lib loads both after the theme (DateTimePicker.js of
  // the ui-lib), styles.layer.css with the rules in a layer and styles.css
  // without one
  const datesIndicator = (file: string) =>
    cssRules(
      fs.readFileSync(
        path.join(process.cwd(), 'node_modules/@mantine/dates', file),
        'utf8',
      ),
    ).filter(
      rule =>
        rule.selector.includes('::-webkit-calendar-picker-indicator') &&
        rule.declarations.some(d => d.prop === 'display'),
    );

  // the declarations of the rule of the theme with exactly this selector
  const declarationsOfSelector = (selector: string) =>
    theme
      .find(r => r.selector === selector)
      ?.declarations.map(d => `${d.prop}: ${d.value}`) ?? [];

  // the time field as the schedules draw it (SchedulingFormGroup.tsx)
  const renderTimeField = () => {
    const {render} = rendererWith({});
    render(
      <TimePicker
        label="Start Time"
        name="startTime"
        value="10:00"
        onChange={() => {}}
      />,
    );
    return {
      input: document.querySelector('input.mantine-TimeInput-input'),
      clock: document.querySelector('.mantine-TimeInput-section'),
    };
  };

  // guard: passes before and after the change; without it, an update of the
  // ui-lib or of Mantine that changed the classes would take the effect of the
  // rules away without any test going red
  test('the time field of the ui-lib, as drawn, has the classes of Mantine that the theme selects', () => {
    const {input, clock} = renderTimeField();
    expect(input).not.toBeNull();
    expect(input).toHaveAttribute('type', 'time');
    // the class of the TimeInput of @mantine/dates, whose rule hides the native
    // button
    expect(input).toHaveClass('m_468e7eda');
    expect(clock).not.toBeNull();
    expect(clock).toHaveClass('m_82577fc2');
    expect(clock?.querySelector('svg')).not.toBeNull();
  });

  test('the theme declares the native button under the clock and lets the click pass through the clock, with !important', () => {
    const {input, clock} = renderTimeField();
    // without the !important, the rule of Mantine would win by the order
    expect(mantineClock.length).toBeGreaterThan(0);
    expect(
      winningValue(
        [...theme, ...mantineClock],
        clock as Element,
        'pointer-events',
        {hover: false},
      ),
    ).toBe('none');
    expect(
      winningValue(theme, input as Element, 'position', {hover: false}),
    ).toBe('relative');
    expect(declarationsOfSelector('.mantine-TimeInput-section')).toEqual([
      'pointer-events: none !important',
    ]);
    expect(declarationsOfSelector('.mantine-TimeInput-input')).toEqual([
      'position: relative !important',
    ]);
    // the native button is compared as text, on purpose: jsdom draws nothing,
    // and only the rehearsal in the browser proves the click (§6.2 of the
    // design); its display is measured in the cascade in the next test
    expect(
      declarationsOfSelector(
        '.mantine-TimeInput-input:not(:disabled)::-webkit-calendar-picker-indicator',
      ),
    ).toEqual([
      'display: block !important',
      'position: absolute !important',
      'right: 0 !important',
      'top: 0 !important',
      'width: 34px !important',
      'height: 100% !important',
      'margin: 0 !important',
      'padding: 0 !important',
      'opacity: 0 !important',
      'cursor: pointer !important',
    ]);
    // the only rule of the theme with the native button: it does not come back
    // to the disabled field
    expect(
      theme.filter(rule =>
        rule.selector.includes('::-webkit-calendar-picker-indicator'),
      ),
    ).toHaveLength(1);
  });

  test('the native button of the theme beats the rules of @mantine/dates that hide it', () => {
    // A pseudo-element matches no element, so winningValue does not serve
    // here: the cascade is taken rule by rule, with the theme first in the
    // order. Against the rules without a layer, the cascade decides; the rules
    // in a layer lose to the theme, which has none, unless they carry an
    // !important, which in a layer beats one without a layer.
    const selector =
      '.mantine-TimeInput-input:not(:disabled)::-webkit-calendar-picker-indicator';
    const display = theme
      .find(r => r.selector === selector)
      ?.declarations.filter(d => d.prop === 'display')
      .pop();
    expect(display?.value).toBe('block !important');
    const ofTheme = {important: true, spec: specificity(selector), order: 0};
    const withoutLayer = datesIndicator('styles.css');
    const inLayer = datesIndicator('styles.layer.css');
    expect(withoutLayer.length).toBeGreaterThan(0);
    expect(inLayer.length).toBeGreaterThan(0);
    withoutLayer.forEach((rule, index) => {
      const value =
        rule.declarations.filter(d => d.prop === 'display').pop()?.value ?? '';
      selectorItems(rule.selector)
        .filter(item => item.includes('::-webkit-calendar-picker-indicator'))
        .forEach(item => {
          const ofMantine = {
            important: /!important/i.test(value),
            spec: specificity(item),
            order: index + 1,
          };
          expect(stronger(ofTheme, ofMantine), item).toBe(true);
        });
    });
    inLayer.forEach(rule => {
      rule.declarations
        .filter(d => d.prop === 'display')
        .forEach(d =>
          expect(d.value, rule.selector).not.toMatch(/!important/i),
        );
    });
  });
});
