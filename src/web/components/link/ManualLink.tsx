/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {isDefined} from 'gmp/utils/identity';
import BlankLink, {type BlankLinkProps} from 'web/components/link/BlankLink';
import useManualURL from 'web/hooks/useManualURL';

export interface ManualLinkProps extends Omit<BlankLinkProps, 'to'> {
  anchor?: string;
  highlight?: string;
  lang?: string;
  page: string;
  searchTerm?: string;
}

const ManualLink = ({
  anchor,
  'data-testid': dataTestId = 'manual-link',
  page,
  searchTerm,
  lang,
  highlight,
  ...props
}: ManualLinkProps) => {
  const manualURL = useManualURL(lang);

  let url = manualURL + '/' + page + '.html';

  if (page === 'search' && isDefined(searchTerm)) {
    url += '?q=' + searchTerm;
  } else if (isDefined(highlight)) {
    url += '?highlight=' + highlight;
  } else if (isDefined(anchor)) {
    url += '#' + anchor;
  }
  // Suricatoos: the manual is the one of Greenbone; until Suricatoos has
  // documentation of its own, the theme hides every link to it by this attribute
  // (the ManualIcon of the pages included), and the link stays on the page.
  return (
    <BlankLink
      {...props}
      data-sur-manual=""
      data-testid={dataTestId}
      to={url}
    />
  );
};

export default ManualLink;
