/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type FilterType} from 'gmp/models/filter';
import SelectionType, {type SelectionTypeType} from 'web/utils/selection-type';

/** Resolves the bulk input for the current page selection mode. */
const resolveBulkInput = <TEntity>(
  selectionType: SelectionTypeType,
  selectedEntities: TEntity[],
  filter: FilterType,
  allEntities: TEntity[],
): TEntity[] | FilterType => {
  if (selectionType === SelectionType.SELECTION_USER) {
    return selectedEntities;
  }
  if (selectionType === SelectionType.SELECTION_FILTER) {
    return filter.all();
  }
  return allEntities;
};

export default resolveBulkInput;
