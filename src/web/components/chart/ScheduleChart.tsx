/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useState} from 'react';
import {scaleBand, scaleUtc} from 'd3-scale';
import {type TranslateFunc} from 'gmp/locale';
import date, {type Date as GmpDate} from 'gmp/models/date';
import {isDefined} from 'gmp/utils/identity';
import {shorten} from 'gmp/utils/string';
import Axis from 'web/components/chart/base/Axis';
import ChartWithEmptyState from 'web/components/chart/base/ChartWithEmptyState';
import Group from 'web/components/chart/base/Group';
import {type LegendData} from 'web/components/chart/base/Legend';
import Svg, {type SvgRef} from 'web/components/chart/base/Svg';
import ToolTip from 'web/components/chart/base/ToolTip';
import path from 'web/components/chart/utils/Path';
import Layout from 'web/components/layout/Layout';
import useDateTimeFormatPreferences from 'web/hooks/useDateTimeFormatPreferences';
import useTranslation from 'web/hooks/useTranslation';
import Theme from 'web/utils/theme';
import {formattedUserSettingDateTimeWithTimeZone} from 'web/utils/user-setting-time-date-formatters';

interface FutureRun {
  label: string;
  futureRun: number;
}

interface TriangleProps {
  x?: number;
  y?: number;
  height: number;
  width?: number;
  toolTip?: React.ReactNode;
}

interface ScheduleData extends LegendData {
  starts: GmpDate[];
  isInfinite?: boolean;
  duration?: number;
  period?: number;
}

interface ClonedScheduleData extends ScheduleData {
  start: GmpDate;
}

interface ScheduleChartProps {
  data?: ScheduleData[];
  height: number;
  svgRef?: SvgRef;
  width: number;
  yAxisLabel?: string;
  startDate?: GmpDate;
  endDate?: GmpDate;
}

const ONE_DAY = 60 * 60 * 24;

const margin = {
  top: 30,
  right: 40,
  bottom: 60,
  left: 60,
  triangle: 10,
} as const;

const MAX_LABEL_LENGTH = 25;
const HOVER_TRANSITION = 'opacity 180ms ease-in-out';

const tickFormat = (value: string | number | Date) => {
  return shorten(String(value), MAX_LABEL_LENGTH);
};

const STROKE_GRADIENT_ID = 'green_stroke_gradient';

const getFutureRunLabel = (runs: number, _: TranslateFunc) => {
  if (runs === Number.POSITIVE_INFINITY) {
    return _('More runs not shown');
  }
  if (runs === 1) {
    return _('One more run not shown');
  }
  return _('{{num}} more runs not shown', {num: runs});
};

const cloneSchedule = (d: ScheduleData, start: GmpDate, _: TranslateFunc) => {
  const {duration = 0} = d;
  const toolTip =
    duration === 0
      ? _('{{name}} Start: {{date}}', {
          name: String(d.label),
          date: formattedUserSettingDateTimeWithTimeZone(start) as string,
        })
      : _('{{name}} Start: {{startDate}} End: {{endDate}}', {
          name: String(d.label),
          startDate: formattedUserSettingDateTimeWithTimeZone(start) as string,
          endDate: formattedUserSettingDateTimeWithTimeZone(
            start.clone().add(duration, 'seconds'),
          ) as string,
        });
  return {
    ...d,
    start,
    toolTip,
  } as ClonedScheduleData;
};

const StrokeGradient = () => (
  <defs>
    <linearGradient id={STROKE_GRADIENT_ID} x1="0%" x2="100%" y1="0%" y2="0%">
      <stop offset="0%" stopColor={Theme.accent} stopOpacity="1.0" />
      <stop offset="25%" stopColor={Theme.accent} stopOpacity="1.0" />
      <stop offset="100%" stopColor={Theme.accent} stopOpacity="0.1" />
    </linearGradient>
  </defs>
);

const strokeGradientUrl = `url(#${STROKE_GRADIENT_ID})`;

const FILL_GRADIENT_ID = 'green_fill_gradient';

const FillGradient = () => (
  <defs>
    <linearGradient id={FILL_GRADIENT_ID} x1="0%" x2="100%" y1="0%" y2="0%">
      <stop offset="0%" stopColor={Theme.successSurface} stopOpacity="1.0" />
      <stop offset="25%" stopColor={Theme.successSurface} stopOpacity="1.0" />
      <stop offset="100%" stopColor={Theme.successSurface} stopOpacity="0.1" />
    </linearGradient>
  </defs>
);

const fillGradientUrl = `url(#${FILL_GRADIENT_ID})`;

const TRIANGLE_WIDTH = 20;

const Triangle = ({
  x = 0,
  y = 0,
  height,
  width = TRIANGLE_WIDTH,
  toolTip,
}: TriangleProps) => {
  const d = path()
    .move(x, y)
    .line(x, y + height)
    .line(x + width, y + height / 2)
    .close();
  return (
    <ToolTip content={toolTip}>
      {({targetRef, hide, show}) => (
        <path
          ref={targetRef as React.Ref<SVGPathElement>}
          d={String(d)}
          data-testid="schedule-future-run"
          fill={Theme.accent}
          opacity="0.5"
          stroke={Theme.accent}
          onMouseEnter={show}
          onMouseLeave={hide}
        />
      )}
    </ToolTip>
  );
};

const ScheduleChart = ({
  data = [],
  height,
  svgRef,
  width,
  yAxisLabel,
  startDate = date(),
  endDate,
}: ScheduleChartProps) => {
  const [_] = useTranslation();
  useDateTimeFormatPreferences();
  const [hoveredScheduleIndex, setHoveredScheduleIndex] = useState<number>();

  const resolvedEndDate = endDate ?? startDate.clone().add(7, 'days');

  const yValues = data.map(d => d.label);

  const maxLabelLength = Math.max(
    ...yValues.map(val => val.toString().length),
    MAX_LABEL_LENGTH,
  );

  // adjust left margin for label length on horizontal bars
  // 4px for each letter is just a randomly chosen value
  const marginLeft =
    margin.left + Math.min(MAX_LABEL_LENGTH, maxLabelLength) * 4;

  const maxWidth = width - marginLeft - margin.right;
  const maxHeight = height - margin.top - margin.bottom;

  const xScale = scaleUtc()
    .range([0, maxWidth])
    .domain([startDate.toDate(), resolvedEndDate.toDate()]);

  const yScale = scaleBand()
    .range([0, maxHeight])
    .domain(yValues.map(String))
    .padding(0.125);

  const futureRuns: FutureRun[] = [];
  let schedules: ClonedScheduleData[] = [];

  for (const d of data) {
    const {label, isInfinite = false, starts} = d;

    schedules = [
      ...schedules,
      ...starts.map(next => cloneSchedule(d, next, _)),
    ];

    const futureRun = isInfinite ? Number.POSITIVE_INFINITY : starts.length;

    if (futureRun > 1) {
      futureRuns.push({
        label: String(label),
        futureRun,
      });
    }
  }

  const bandwidth = yScale.bandwidth();
  return (
    <Layout align={['start', 'start']}>
      <Svg
        ref={svgRef}
        data-testid="schedule-chart-svg"
        height={height}
        width={width}
      >
        <ChartWithEmptyState
          data-testid="schedule-chart-empty"
          height={height}
          isEmpty={data.length === 0}
          width={width}
        >
          <>
            <Group left={marginLeft} top={margin.top}>
              <Axis
                left={0}
                orientation="left"
                rangePadding={0}
                scale={yScale}
                tickFormat={tickFormat}
                top={0}
              />
              {yAxisLabel && (
                <text
                  className="axis-label"
                  fill={Theme.textSubtle}
                  fontFamily={Theme.Font.default}
                  fontSize={10}
                  textAnchor="start"
                  x={-45}
                  y={-15}
                >
                  {yAxisLabel}
                </text>
              )}
              <Axis
                numTicks={7}
                orientation="bottom"
                rangePadding={0}
                scale={xScale}
                tickLabelRotation={-30}
                top={maxHeight}
              />
              <StrokeGradient />
              <FillGradient />
              {schedules.map((d, index) => {
                const {duration = 0, period = 0, start, label} = d;

                const startX = xScale(start);

                let end = start.clone();
                const hasDuration = duration > 0;
                if (hasDuration) {
                  end = end.add(d.duration as number, 'seconds');
                } else if (period > 0) {
                  end = end.add(Math.min(period, ONE_DAY), 'seconds');
                } else {
                  end = end.add(1, 'day');
                }

                if (end.isAfter(resolvedEndDate)) {
                  end = resolvedEndDate;
                }

                const endX = xScale(end.toDate());
                const rwidth = endX - startX;
                return (
                  <ToolTip
                    key={`${d.label}-${d.start.unix()}`}
                    content={d.toolTip}
                  >
                    {({targetRef, show, hide}) => (
                      <rect
                        ref={targetRef as React.Ref<SVGRectElement>}
                        data-testid={`schedule-bar-${index}`}
                        fill={
                          hasDuration ? Theme.successSurface : fillGradientUrl
                        }
                        height={bandwidth}
                        opacity={
                          isDefined(hoveredScheduleIndex) &&
                          hoveredScheduleIndex !== index
                            ? 0.35
                            : 1
                        }
                        rx="4"
                        ry="4"
                        stroke={hasDuration ? Theme.accent : strokeGradientUrl}
                        style={{transition: HOVER_TRANSITION}}
                        width={rwidth}
                        x={startX}
                        y={yScale(String(label))}
                        onMouseEnter={() => {
                          show();
                          setHoveredScheduleIndex(index);
                        }}
                        onMouseLeave={() => {
                          hide();
                          setHoveredScheduleIndex(undefined);
                        }}
                      />
                    )}
                  </ToolTip>
                );
              })}
            </Group>
            <Group
              left={width - margin.triangle - TRIANGLE_WIDTH}
              top={margin.top}
            >
              {futureRuns.map(run => (
                <Triangle
                  key={run.label}
                  height={bandwidth}
                  toolTip={getFutureRunLabel(run.futureRun, _)}
                  y={yScale(run.label)}
                />
              ))}
            </Group>
          </>
        </ChartWithEmptyState>
      </Svg>
    </Layout>
  );
};

export default ScheduleChart;
