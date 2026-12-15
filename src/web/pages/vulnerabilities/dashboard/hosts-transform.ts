/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {format as d3format} from 'd3-format';
import {parseFloat} from 'gmp/parser';
import {
  percent,
  vulnsByHostsColorScale,
} from 'web/components/dashboard/display/utils';

interface BinConfig {
  min: number;
  max: number;
  color: string;
  binWidth: number;
}

interface HostsFilterValue {
  start: number;
  end: number;
}

interface VulnerabilitiesHostsGroup {
  value: number;
  count: number;
  c_count: number;
}

export interface VulnerabilitiesHostsData {
  groups?: VulnerabilitiesHostsGroup[];
}

export interface TransformedVulnerabilitiesHostsDataItem {
  color: string;
  filterValue: HostsFilterValue;
  id: number;
  toolTip: string;
  x: string;
  y: number;
}

export interface TransformedVulnerabilitiesHostsData extends Array<TransformedVulnerabilitiesHostsDataItem> {
  total: number;
}

const format = d3format('0.1f');

const calculateBins = (
  minHosts: number,
  maxHosts: number,
  totalVulns: number,
): BinConfig[] => {
  if (totalVulns === 0) {
    return [];
  }

  let binQuantity = Math.ceil(Math.log2(totalVulns)) + 1;
  const binWidth =
    minHosts === maxHosts ? 1 : Math.ceil((maxHosts - minHosts) / binQuantity);
  binQuantity = Math.floor((maxHosts - minHosts) / binWidth) + 1;

  const bins: BinConfig[] = [];
  for (let binIndex = 0; binIndex < binQuantity; binIndex++) {
    const min = minHosts + binIndex * binWidth;
    const max = minHosts + (binIndex + 1) * binWidth - 1;
    const perc = binIndex / binQuantity;
    const color = String(vulnsByHostsColorScale(perc));
    bins[binIndex] = {min, max, color, binWidth};
  }
  return bins;
};

const transformHostsData = (
  data: VulnerabilitiesHostsData | undefined = {},
): TransformedVulnerabilitiesHostsData => {
  const {groups = []} = data ?? {};
  const totalVulns =
    groups.length > 0 ? Math.max(...groups.map(val => val.c_count)) : 0;
  const minHosts =
    groups.length > 0 ? Math.min(...groups.map(val => val.value)) : 0;
  const maxHosts =
    groups.length > 0 ? Math.max(...groups.map(val => val.value)) : 0;
  const bins = calculateBins(minHosts, maxHosts, totalVulns);
  const transformedData = bins.map(bin => {
    const {min, max, color, binWidth} = bin;
    const binWithAllMembers = groups.filter(
      group => group.value >= min && group.value <= max,
    );
    const sumOfBinMembers = binWithAllMembers.reduce(
      (prev, current) => prev + (parseFloat(current.count) ?? 0),
      0,
    );
    const yValue = sumOfBinMembers;
    const percentValue = Number(percent(yValue, totalVulns));
    const filterValue = {start: min, end: max};
    return {
      x: binWidth > 1 ? `${min}-${max}` : String(min),
      y: yValue,
      toolTip: `${min} - ${max}: ${yValue} (${format(percentValue)}%)`,
      color,
      id: max,
      filterValue,
    } as TransformedVulnerabilitiesHostsDataItem;
  });

  const result = transformedData as TransformedVulnerabilitiesHostsData;
  result.total = totalVulns;
  return result;
};

export default transformHostsData;
