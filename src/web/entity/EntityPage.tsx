/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import * as ReactIs from 'react-is';
import styled from 'styled-components';
import type Model from 'gmp/models/model';
import {type EntityType, getEntityType, typeName} from 'gmp/utils/entity-type';
import {isDefined} from 'gmp/utils/identity';
import {shorten} from 'gmp/utils/string';
import ToolBar from 'web/components/bar/ToolBar';
import ErrorMessage from 'web/components/error/ErrorMessage';
import Message from 'web/components/error/Message';
import Layout from 'web/components/layout/Layout';
import Loading from 'web/components/loading/Loading';
import Section from 'web/components/section/Section';
import EntityInfo from 'web/entity/EntityInfo';
import useTranslation from 'web/hooks/useTranslation';

interface InfoComponentProps<TEntity> {
  entity: TEntity;
}

interface ToolBarIconsComponentProps<TEntity> {
  entity: TEntity;
}

interface SectionComponentProps {
  className: string;
  children: React.ReactNode;
  extra: React.ReactNode;
  img: React.ReactElement;
  title: React.ReactNode;
}

interface EntityError {
  status: number;
  message: string;
}

interface EntityPageProps<TEntity extends Model> {
  children: (entity: TEntity) => React.ReactNode;
  entity?: TEntity;
  entityError?: EntityError;
  entityType?: EntityType;
  infoComponent?:
    | React.ComponentType<InfoComponentProps<TEntity>>
    | React.ReactElement
    | false;
  isLoading: boolean;
  sectionComponent?: React.ComponentType<SectionComponentProps> | false;
  sectionIcon: React.ReactElement;
  title: string;
  titleAddon?: React.ReactNode;
  renderToolBarIcons?: (entity: TEntity) => React.ReactNode;
  toolBarIcons?:
    | React.ComponentType<ToolBarIconsComponentProps<TEntity>>
    | React.ReactElement;
}

export const Col = styled.col`
  width: ${props => props.width};
`;

const ErrorContent = styled.div`
  white-space: pre;
`;

const MessageContent = styled.div`
  white-space: pre;
`;

const EntityPage = <TEntity extends Model>({
  children,
  infoComponent: InfoComponent,
  sectionIcon,
  sectionComponent: SectionComponent,
  entity,
  entityError,
  entityType,
  isLoading = true,
  title,
  titleAddon,
  renderToolBarIcons,
  toolBarIcons: ToolBarIconsComponent,
  ...props
}: EntityPageProps<TEntity>) => {
  const [_] = useTranslation();
  const resolvedEntityType =
    entityType ?? (isDefined(entity) ? getEntityType(entity) : undefined);

  const renderToolbarIcons = () => {
    if (!isDefined(entity)) {
      return null;
    }

    if (renderToolBarIcons) {
      return renderToolBarIcons(entity);
    }

    if (ReactIs.isElement(ToolBarIconsComponent)) {
      return ToolBarIconsComponent;
    }

    if (ReactIs.isValidElementType(ToolBarIconsComponent)) {
      return <ToolBarIconsComponent entity={entity} {...props} />;
    }

    return null;
  };

  const renderInfo = () => {
    if (!isDefined(entity)) {
      return null;
    }

    if (!isDefined(InfoComponent)) {
      InfoComponent = EntityInfo;
    }

    if (ReactIs.isElement(InfoComponent)) {
      return <Layout align="start">{InfoComponent}</Layout>;
    }

    if (ReactIs.isValidElementType(InfoComponent)) {
      return (
        <Layout align="start">
          <InfoComponent entity={entity} />
        </Layout>
      );
    }

    return null;
  };

  const renderSection = () => {
    if (!isDefined(SectionComponent)) {
      SectionComponent = Section;
    }
    if (SectionComponent === false) {
      return null;
    }

    let sectionTitle: React.ReactNode = title;
    if (isDefined(entity)) {
      sectionTitle = title + ': ' + shorten(entity.name, 80);
    }

    if (isDefined(titleAddon)) {
      sectionTitle = (
        <Layout align={['start', 'start']} flex="column">
          <span>{sectionTitle}</span>
          {titleAddon}
        </Layout>
      );
    }

    return (
      <SectionComponent
        className="entity-section"
        extra={renderInfo()}
        img={sectionIcon}
        title={sectionTitle}
      >
        {children(entity as TEntity)}
      </SectionComponent>
    );
  };

  if (!isDefined(entity)) {
    if (isLoading) {
      return <Loading />;
    }
    if (isDefined(entityError)) {
      if (entityError.status === 404) {
        let content = _(
          '\nYou might have followed an incorrect link and the {{entity}} ' +
            'does not exist.',
          {entity: typeName(resolvedEntityType)},
        );

        if (resolvedEntityType === 'cpe') {
          content = _(
            '\nThis could have the following reasons:\n' +
              '1. The CPE might not be included in the official NVD CPE dictionary ' +
              'yet, and no additional information is available.\n' +
              '2. You might have followed an incorrect link and the CPE does ' +
              'not exist.',
          );
        }

        if (resolvedEntityType === 'cve') {
          content = _(
            '\nThis could have the following reasons:\n' +
              '1. The CVE might not be included in the SCAP database yet. ' +
              'For new CVEs it can take a month or more until they become ' +
              'available.\n' +
              '2. You might have followed an incorrect link and the CVE does ' +
              'not exist.',
          );
        }

        if (resolvedEntityType === 'cpe' || resolvedEntityType === 'cve') {
          return (
            <Message
              flex="column"
              message={_(
                'The {{entity}} you were looking for could not be found.',
                {
                  entity: typeName(resolvedEntityType),
                },
              )}
            >
              <MessageContent>{content}</MessageContent>
            </Message>
          );
        }

        return (
          <ErrorMessage
            flex="column"
            message={_(
              'The {{entity}} you were looking for could not be found.',
              {
                entity: typeName(resolvedEntityType),
              },
            )}
          >
            <ErrorContent>{content}</ErrorContent>
          </ErrorMessage>
        );
      }

      return <ErrorMessage message={entityError.message} />;
    }
    return null;
  }

  return (
    <Layout align="start" flex="column" grow="1">
      <ToolBar>{renderToolbarIcons()}</ToolBar>
      {renderSection()}
    </Layout>
  );
};

export default EntityPage;
