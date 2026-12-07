/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type RefObject, type ReactNode, type Ref} from 'react';
import styled from 'styled-components';
import {type ToString} from 'gmp/types';
import {isDefined} from 'gmp/utils/identity';
import LegendLabel from 'web/components/chart/base/LegendLabel';
import {DEFAULT_SHAPE_SIZE} from 'web/components/chart/base/LegendLine';
import ToolTip, {type ToolTipRef} from 'web/components/chart/base/ToolTip';
import Theme from 'web/utils/theme';

interface RectProps {
  color: string;
}

interface StyledLegendProps {
  $maxHeight?: number;
}

export interface LegendData {
  color: ToString;
  label: ToString;
  toolTip?: ReactNode;
}

interface LegendRenderProps<TData extends LegendData> {
  d: TData;
  toolTipProps: {
    ref?: ToolTipRef;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
  };
  onItemClick?: (d: TData) => void;
}

interface LegendProps<TData extends LegendData = LegendData> {
  children?: (props: LegendRenderProps<TData>) => ReactNode;
  data: TData[];
  maxHeight?: number;
  legendRef?: LegendRef;
  onItemClick?: (d: TData) => void;
}

export type LegendRef = RefObject<HTMLElement | null>;

const StyledLegend = styled.div<StyledLegendProps>`
  padding: 5px 10px;
  margin: 10px 5px;
  display: flex;
  flex-direction: column;
  width: max-content;
  flex: 0 0 max-content;
  align-self: flex-start;
  max-height: ${({$maxHeight}) => isDefined($maxHeight) && `${$maxHeight}px`};
  overflow-y: ${({$maxHeight}) => isDefined($maxHeight) && 'auto'};
  user-select: none;
  color: var(--sur-text-dim, ${Theme.black});
  font-size: 12px;
  opacity: 1;
`;

export const Item = styled.div`
  display: flex;
  flex-direction: row;
  flex-shrink: 0;
  align-items: center;
  white-space: nowrap;
  margin: 5px 0;
  ${props =>
    isDefined(props.onClick)
      ? {
          cursor: 'pointer',
        }
      : undefined};
`;

const Rect = styled.div<RectProps>`
  display: flex;
  align-items: center;
  flex-shrink: 0;
  width: 11px;
  height: 11px;
  margin-right: 3px;
  border-radius: 50%;
  background-color: ${props => props.color};
  border-radius: 4px;
`;

const Legend = <TData extends LegendData = LegendData>({
  data,
  children,
  maxHeight,
  onItemClick,
  legendRef,
}: LegendProps<TData>) => (
  <StyledLegend ref={legendRef as Ref<HTMLDivElement>} $maxHeight={maxHeight}>
    {data.map(d => (
      <ToolTip
        key={String(d.label)}
        color={String(d.color)}
        content={d.toolTip}
      >
        {({targetRef, hide, show}) =>
          isDefined(children) ? (
            children({
              d,
              toolTipProps: {
                ref: targetRef,
                onMouseEnter: show,
                onMouseLeave: hide,
              },
              onItemClick,
            })
          ) : (
            <Item
              ref={targetRef as Ref<HTMLDivElement>}
              onClick={
                isDefined(onItemClick) ? () => onItemClick(d) : undefined
              }
              onMouseEnter={show}
              onMouseLeave={hide}
            >
              <Rect color={String(d.color)} />
              <LegendLabel>{String(d.label)}</LegendLabel>
            </Item>
          )
        }
      </ToolTip>
    ))}
  </StyledLegend>
);

export default Legend;
