/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {type ReactNode} from 'react';
import {useNavigate, useParams} from 'react-router';
import QueryFilter from 'gmp/models/filter/query-filter';
import type OciImageTarget from 'gmp/models/oci-image-target';
import ErrorPanel from 'web/components/error/ErrorPanel';
import useDownload from 'web/components/form/useDownload';
import {TargetIcon} from 'web/components/icon';
import PageTitle from 'web/components/layout/PageTitle';
import Loading from 'web/components/loading/Loading';
import useDialogNotification from 'web/components/notification/useDialogNotification';
import Tab from 'web/components/tab/Tab';
import TabLayout from 'web/components/tab/TabLayout';
import TabList from 'web/components/tab/TabList';
import TabPanel from 'web/components/tab/TabPanel';
import TabPanels from 'web/components/tab/TabPanels';
import Tabs from 'web/components/tab/Tabs';
import TabsContainer from 'web/components/tab/TabsContainer';
import EntitiesTab from 'web/entity/EntitiesTab';
import EntityPage from 'web/entity/EntityPage';
import EntityPermissions from 'web/entity/EntityPermissions';
import {goToDetails, goToList} from 'web/entity/navigation';
import EntityTags from 'web/entity/Tags';
import {useGetOciImageTarget} from 'web/hooks/use-query/oci-image-targets';
import {useGetPermissions} from 'web/hooks/use-query/permissions';
import useCapabilities from 'web/hooks/useCapabilities';
import useTranslation from 'web/hooks/useTranslation';
import ContainerImageTargetDetails from 'web/pages/container-image-targets/ContainerImageTargetDetails';
import ContainerImageTargetDetailsToolBarIcons from 'web/pages/container-image-targets/ContainerImageTargetDetailsToolBarIcons';
import ContainerImageTargetsComponent from 'web/pages/container-image-targets/ContainerImageTargetsComponent';

const ContainerImageTargetDetailsPage = () => {
  const [_] = useTranslation();
  const {id} = useParams<{id: string}>();
  const navigate = useNavigate();
  const capabilities = useCapabilities();
  const {dialogNotification, showError} = useDialogNotification();
  const {downloadComponent, download} = useDownload();
  const {data: entity, isLoading, error, refetch} = useGetOciImageTarget({id});
  const canReadPermissions = capabilities.mayAccess('permission');
  const {
    data: permissionsData,
    error: permissionsError,
    isFetched: hasFetchedPermissions,
    isFetching: isFetchingPermissions,
    isPending: isPermissionsPending,
    refetch: refetchPermissions,
  } = useGetPermissions({
    filter: QueryFilter.fromString(`resource_uuid=${id}`).all(),
    enabled: Boolean(entity && canReadPermissions),
  });
  const permissions = permissionsData?.entities ?? [];
  const status =
    error && 'status' in error && typeof error.status === 'number'
      ? error.status
      : 0;
  const entityError = error ? {status, message: error.message} : undefined;

  const handleTargetChanged = () => {
    void refetch();
  };

  const handlePermissionsChanged = () => {
    void refetchPermissions();
  };

  const retryingPermissions =
    isFetchingPermissions && hasFetchedPermissions && !permissionsData;
  let permissionsFeedback: ReactNode;
  if (canReadPermissions) {
    if (permissionsError || retryingPermissions) {
      permissionsFeedback = (
        <ErrorPanel
          action={{
            label: _('Retry'),
            onClick: handlePermissionsChanged,
            isLoading: isFetchingPermissions,
          }}
          message={_('Could not load permissions.')}
        />
      );
    } else if (isPermissionsPending) {
      permissionsFeedback = <Loading label={_('Loading permissions...')} />;
    }
  }

  return (
    <>
      {dialogNotification}
      {downloadComponent}
      <ContainerImageTargetsComponent
        onCloned={goToDetails('ociimagetarget', navigate)}
        onCreated={goToDetails('ociimagetarget', navigate)}
        onDeleted={goToList('ociimagetarget', navigate)}
        onDownloadError={showError}
        onDownloaded={download}
        onSaved={handleTargetChanged}
      >
        {({
          clone,
          create,
          delete: deleteTarget,
          download: exportTarget,
          edit,
        }) => (
          <EntityPage<OciImageTarget>
            entity={entity}
            entityError={entityError}
            entityType="ociimagetarget"
            isLoading={isLoading}
            renderToolBarIcons={target => (
              <ContainerImageTargetDetailsToolBarIcons
                entity={target}
                onClone={target => {
                  void clone(target).catch(showError);
                }}
                onCreate={create}
                onDelete={target => {
                  void deleteTarget(target).catch(showError);
                }}
                onDownload={exportTarget}
                onEdit={edit}
              />
            )}
            sectionIcon={<TargetIcon size="large" />}
            title={_('Container Image Target')}
          >
            {target => (
              <>
                <PageTitle
                  title={_('Container Image Target: {{- name}}', {
                    name: target.name as string,
                  })}
                />
                <TabsContainer flex="column" grow="1">
                  <TabLayout align={['start', 'end']} grow="1">
                    <TabList align={['start', 'stretch']}>
                      <Tab>{_('Information')}</Tab>
                      <EntitiesTab entities={target.userTags}>
                        {_('User Tags')}
                      </EntitiesTab>
                      {permissionsFeedback ? (
                        <Tab>{_('Permissions')}</Tab>
                      ) : (
                        <EntitiesTab entities={permissions}>
                          {_('Permissions')}
                        </EntitiesTab>
                      )}
                    </TabList>
                  </TabLayout>
                  <Tabs>
                    <TabPanels>
                      <TabPanel>
                        <ContainerImageTargetDetails entity={target} />
                      </TabPanel>
                      <TabPanel>
                        <EntityTags
                          entity={target}
                          onChanged={handleTargetChanged}
                          onError={showError}
                        />
                      </TabPanel>
                      <TabPanel>
                        {permissionsFeedback ?? (
                          <EntityPermissions
                            entity={target}
                            permissions={permissions}
                            onChanged={handlePermissionsChanged}
                            onDownloaded={download}
                            onError={showError}
                          />
                        )}
                      </TabPanel>
                    </TabPanels>
                  </Tabs>
                </TabsContainer>
              </>
            )}
          </EntityPage>
        )}
      </ContainerImageTargetsComponent>
    </>
  );
};

export default ContainerImageTargetDetailsPage;
