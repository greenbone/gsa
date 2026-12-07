/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import {_} from 'gmp/locale/lang';
import {
  DownloadIcon,
  FilterIcon,
  LegendIcon,
} from 'web/components/icon';
interface DataDisplayIconsState {
  showLegend?: boolean;
}

interface DataDisplayIconsProps<S extends DataDisplayIconsState> {
  setState: (func: StateFunc<S>) => S;
  showCsvDownload?: boolean;
  showSvgDownload?: boolean;
  showFilterSelection?: boolean;
  showToggleLegend?: boolean;
  onDownloadCsvClick?: () => void;
  onDownloadSvgClick?: () => void;
  onSelectFilterClick?: () => void;
}

interface DonutChartState extends DataDisplayIconsState {
  show3d: boolean;
}

type StateFunc<S> = (state: S) => S;

export const renderDonutChartIcons = <S extends DonutChartState>({
  setState,
  ...iconsProps
}: DataDisplayIconsProps<S>): React.ReactNode => (
  <DataDisplayIcons {...iconsProps} setState={setState} />
);

const DataDisplayIcons = <S extends DataDisplayIconsState>({
  setState,
  showSvgDownload = true,
  showFilterSelection = true,
  showToggleLegend = true,
  onDownloadSvgClick,
  onSelectFilterClick,
}: DataDisplayIconsProps<S>) => (
  <React.Fragment>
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
          setState(({showLegend}: S) => ({showLegend: !showLegend}) as S);
        }}
      />
    )}
  </React.Fragment>
);

export default DataDisplayIcons;
