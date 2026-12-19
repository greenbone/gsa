/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {_} from 'gmp/locale/lang';
import {type DisplaySetStateFunc} from 'web/components/dashboard/display';
import {DownloadIcon, FilterIcon, LegendIcon} from 'web/components/icon';

interface DataDisplayIconsState {
  showLegend?: boolean;
}

export interface DataDisplayIconsProps<TState extends DataDisplayIconsState> {
  setState: DisplaySetStateFunc<TState>;
  showCsvDownload?: boolean;
  showSvgDownload?: boolean;
  showFilterSelection?: boolean;
  showToggleLegend?: boolean;
  onDownloadCsvClick?: () => void;
  onDownloadSvgClick?: () => void;
  onSelectFilterClick?: () => void;
}

const DataDisplayIcons = <TState extends DataDisplayIconsState>({
  setState,
  showSvgDownload = true,
  showFilterSelection = true,
  showToggleLegend = true,
  onDownloadSvgClick,
  onSelectFilterClick,
}: DataDisplayIconsProps<TState>) => (
  <>
    {showFilterSelection && (
      <FilterIcon
        aria-label={_('Select Filter')}
        title={_('Select Filter')}
        onClick={onSelectFilterClick}
      />
    )}
    {showSvgDownload && (
      <DownloadIcon
        aria-label={_('Download SVG')}
        title={_('Download SVG')}
        onClick={onDownloadSvgClick}
      />
    )}
    {showToggleLegend && (
      <LegendIcon
        aria-label={_('Toggle Legend')}
        title={_('Toggle Legend')}
        onClick={() => {
          setState(
            (state: TState | undefined) =>
              ({showLegend: !state?.showLegend}) as TState,
          );
        }}
      />
    )}
  </>
);

export default DataDisplayIcons;
