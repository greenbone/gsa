/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type DirectoryComputer} from 'gmp/models/active-directory';
import useTranslation from 'web/hooks/useTranslation';
import ComputerList from 'web/pages/active-directory/ComputerList';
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
}

const UnmatchedComputerList = ({
  computers,
  matchingUnavailable,
  selectedIds,
  sourceId,
  truncated,
  onSelect,
}: UnmatchedComputerListProps) => {
  const [_] = useTranslation();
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
      {computers.length === 0 ? (
        <DirectoryEmptyNotice>
          {_('No computers without an AD scan target in the returned results.')}
        </DirectoryEmptyNotice>
      ) : (
        <div>
          <DirectoryHeader $depth={0}>
            <span>{_('Computer')}</span>
            <span>{_('Operating system')}</span>
            <span>{_('Parent directory')}</span>
            <span aria-hidden="true" />
          </DirectoryHeader>
          <ComputerList
            showParentDirectory
            computers={computers}
            depth={0}
            selectedIds={selectedIds}
            selectionPending={false}
            sourceId={sourceId}
            onSelect={onSelect}
          />
        </div>
      )}
    </>
  );
};

export default UnmatchedComputerList;
