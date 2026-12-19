/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React, {useContext, useLayoutEffect, useRef, useState} from 'react';
import {ActionIcon, type ActionIconProps, Button} from '@mantine/core';
import {type LucideIcon} from 'lucide-react';
import {isDefined} from 'gmp/utils/identity';
import SurToolbarContext from 'web/components/suricatoos/toolbar/sur-toolbar-context';
import useIconSize, {type IconSizeType} from 'web/hooks/useIconSize';
import useTranslation from 'web/hooks/useTranslation';
import Theme from 'web/utils/theme';

export type ExtendedIconSize = IconSizeType | [string, string];

export interface DynamicIconProps<TValue = string | undefined> extends Omit<
  ActionIconProps,
  'size' | 'children'
> {
  icon: LucideIcon | React.ComponentType<React.SVGProps<SVGSVGElement>>;
  ariaLabel?: string;
  size?: ExtendedIconSize;
  color?: string;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  loadingTitle?: string;
  value?: TValue;
  dataTestId?: string;
  forceStatic?: boolean;
  isLucide?: boolean;
  // Suricatoos: the default identifier of the registry of icons (createIcon),
  // which the page cannot change; it is not passed on to the element
  iconId?: string;
  onClick?: (value: TValue) => void | Promise<void>;
}

export function DynamicIcon<TValue = string | undefined>({
  icon: Icon,
  ariaLabel,
  size = 'small',
  active = true,
  title,
  loadingTitle,
  color: colorProp,
  value,
  variant = 'transparent',
  dataTestId,
  forceStatic = false,
  isLucide = false,
  iconId,
  onClick,
  ...restProps
}: Readonly<DynamicIconProps<TValue>>) {
  const [_] = useTranslation();
  const [loading, setLoading] = useState(false);
  const isMounted = useRef(true);
  const {width, height} = useIconSize(size);
  const inToolbarOfList = useContext(SurToolbarContext);
  const color = colorProp ?? Theme.text;
  // Suricatoos: the icon of lucide in the default color (the black of the
  // upstream) carries a mark, by which the theme paints it in the dark scheme
  // only (§6.2 of the design); an icon with a color of its own does not
  const defaultColorMark = isLucide && colorProp === undefined ? '' : undefined;

  useLayoutEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  const mantineSize = Array.isArray(size)
    ? Math.max(parseInt(size[0]), parseInt(size[1])) + 'px'
    : size;

  const hasLoadingTitle = loadingTitle ?? _('Loading...');

  const displayedTitle = loading ? hasLoadingTitle : title;

  const handleClick = async () => {
    if (!onClick || !active || loading) {
      return;
    }

    const result = onClick(value as TValue);

    if (
      isDefined(result) &&
      'then' in result &&
      typeof result.then === 'function'
    ) {
      try {
        if (isMounted.current) {
          setLoading(true);
        }
        await result;
      } finally {
        if (isMounted.current) {
          setLoading(false);
        }
      }
    }
  };

  const renderActionIcon = (child: React.ReactNode) => {
    return (
      <ActionIcon
        aria-label={ariaLabel}
        color={color}
        data-sur-icone-padrao={defaultColorMark}
        data-testid={dataTestId}
        disabled={!active || loading}
        loaderProps={{
          type: 'bars',
          color: Theme.textSubtle,
          size: width,
        }}
        loading={loading}
        size={mantineSize}
        title={displayedTitle}
        variant={variant}
        onClick={handleClick}
        {...restProps}
      >
        {child}
      </ActionIcon>
    );
  };

  const renderSpanIcon = (child: React.ReactNode) => {
    return (
      <span
        aria-label={ariaLabel}
        data-sur-icone-padrao={defaultColorMark}
        data-testid={dataTestId}
        style={{display: 'inline-flex'}}
        title={displayedTitle}
      >
        {child}
      </span>
    );
  };

  // Suricatoos: in the toolbar of a list, the New with a click and a title is a
  // button with its title as text (§6.2 of the design). The name of the button is
  // its text, without aria-label; the icon is hidden from assistive technology and
  // takes the color of the text; the color of the button is the one of the theme.
  // The disabled of the caller wins, as in the ActionIcon below.
  if (
    inToolbarOfList &&
    iconId === 'new-icon' &&
    isDefined(onClick) &&
    isDefined(title) &&
    !forceStatic
  ) {
    const {disabled} = restProps;
    return (
      <Button
        data-sur-destaque=""
        data-testid={dataTestId}
        disabled={disabled ?? (!active || loading)}
        leftSection={
          <Icon aria-hidden="true" height={16} strokeWidth={1.5} width={16} />
        }
        loading={loading}
        size="xs"
        title={displayedTitle}
        variant="filled"
        onClick={handleClick}
      >
        {title}
      </Button>
    );
  }

  /*
   * - SVG icons from Lucide package
   */

  if (isLucide) {
    const defaultLucideStrokeWidth = 1.5;
    if (forceStatic || (active && !isDefined(onClick))) {
      return renderSpanIcon(
        <Icon
          color={color}
          height={height}
          strokeWidth={defaultLucideStrokeWidth}
          width={width}
        />,
      );
    }
    return renderActionIcon(
      <Icon
        height={height}
        strokeWidth={defaultLucideStrokeWidth}
        width={width}
      />,
    );
  }

  /*
   * - SVG icons not from Lucide package
   */

  if (forceStatic || (active && !isDefined(onClick))) {
    return renderSpanIcon(
      <Icon
        height={height}
        style={{
          fill: color,
        }}
        width={width}
      />,
    );
  }

  return renderActionIcon(
    <Icon
      height={height}
      style={{fill: active ? 'currentColor' : 'var(--mantine-color-gray-5)'}}
      width={width}
    />,
  );
}
export default DynamicIcon;

DynamicIcon.displayName = 'DynamicIcon';
