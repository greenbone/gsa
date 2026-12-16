/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useId} from 'react';
import {theme} from '@greenbone/ui-lib';
import styled from 'styled-components';
import {type DirectoryComputer} from 'gmp/models/active-directory';
import Checkbox from 'web/components/form/Checkbox';
import useTranslation from 'web/hooks/useTranslation';
import ComputerList from 'web/pages/active-directory/ComputerList';
import {getBranchSelectionSummary} from 'web/pages/active-directory/directory-selection';
import {
  DirectoryEmptyNotice,
  DirectoryHeader,
} from 'web/pages/active-directory/DirectoryLayout';

interface UnmatchedComputerListProps {
  computers: DirectoryComputer[];
  matchingUnavailable: boolean;
  selectedIds: ReadonlySet<string>;
  sourceId: string;
  truncated: boolean;
  onSelect: (computer: DirectoryComputer, checked: boolean) => void;
  onSelectAll: (checked: boolean) => void;
}

const UnmatchedComputerHeader = styled(DirectoryHeader)`
  > :last-child {
    align-items: center;
    gap: var(--mantine-spacing-xs);
  }

  label {
    display: none;
  }

  &[data-empty] > :last-child {
    grid-column: 1 / -1;
    justify-content: flex-end;
  }

  &[data-empty] label {
    display: inline;
  }

  @container ad-directory (max-width: ${theme.breakpoints.xs}) {
    display: grid;

    > span {
      display: none;
    }

    > :last-child {
      grid-column: 1 / -1;
      justify-content: flex-end;
    }

    label {
      display: inline;
    }
  }
`;

const UnmatchedComputerList = ({
  computers,
  matchingUnavailable,
  selectedIds,
  sourceId,
  truncated,
  onSelect,
  onSelectAll,
}: UnmatchedComputerListProps) => {
  const [_] = useTranslation();
  const checkboxId = useId();
  const selectAllLabel = _('Select all loaded computers');
  // The browser has already applied the disabled-computer filter.
  const {checked, indeterminate, selectableCount} = getBranchSelectionSummary(
    computers,
    selectedIds,
    true,
  );
  return (
    <>
      {truncated && (
        <DirectoryEmptyNotice>
          {_('More computers may exist. The search returned partial results.')}
        </DirectoryEmptyNotice>
      )}
      {matchingUnavailable && (
        <DirectoryEmptyNotice>
          {_('Target matching information is unavailable for some computers.')}
        </DirectoryEmptyNotice>
      )}
      <div>
        <UnmatchedComputerHeader
          $depth={0}
          data-empty={computers.length === 0 ? '' : undefined}
        >
          {computers.length > 0 && (
            <>
              <span>{_('Computer')}</span>
              <span>{_('Operating system')}</span>
              <span>{_('Parent directory')}</span>
            </>
          )}
          <div>
            <label htmlFor={checkboxId}>{selectAllLabel}</label>
            <Checkbox
              aria-label={selectAllLabel}
              checked={checked}
              disabled={selectableCount === 0}
              id={checkboxId}
              indeterminate={indeterminate}
              toolTipTitle={selectAllLabel}
              onChange={onSelectAll}
            />
          </div>
        </UnmatchedComputerHeader>
        {computers.length === 0 ? (
          <DirectoryEmptyNotice>
            {_(
              'No computers without an AD scan target in the returned results.',
            )}
          </DirectoryEmptyNotice>
        ) : (
          <ComputerList
            showParentDirectory
            computers={computers}
            depth={0}
            selectedIds={selectedIds}
            selectionPending={false}
            sourceId={sourceId}
            onSelect={onSelect}
          />
        )}
      </div>
    </>
  );
};

export default UnmatchedComputerList;
