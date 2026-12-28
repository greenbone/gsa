/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type OciImageTarget from 'gmp/models/oci-image-target';
import ExportIcon from 'web/components/icon/ExportIcon';
import ListIcon from 'web/components/icon/ListIcon';
import ManualIcon from 'web/components/icon/ManualIcon';
import Divider from 'web/components/layout/Divider';
import IconDivider from 'web/components/layout/IconDivider';
import CloneIcon from 'web/entity/icon/CloneIcon';
import CreateIcon from 'web/entity/icon/CreateIcon';
import EditIcon from 'web/entity/icon/EditIcon';
import TrashIcon from 'web/entity/icon/TrashIcon';
import useTranslation from 'web/hooks/useTranslation';
import {ROUTES} from 'web/route-paths';

interface ContainerImageTargetDetailsToolBarIconsProps {
  entity: OciImageTarget;
  onClone: (entity: OciImageTarget) => void;
  onCreate: () => Promise<void>;
  onDelete: (entity: OciImageTarget) => void;
  onDownload: (entity: OciImageTarget) => Promise<void>;
  onEdit: (entity: OciImageTarget) => Promise<void>;
}

const ContainerImageTargetDetailsToolBarIcons = ({
  entity,
  onClone,
  onCreate,
  onDelete,
  onDownload,
  onEdit,
}: ContainerImageTargetDetailsToolBarIconsProps) => {
  const [_] = useTranslation();
  const displayName = _('Container Image Target');

  return (
    <Divider margin="10px">
      <IconDivider>
        <ManualIcon
          anchor="managing-container-image-targets"
          page="scanning"
          title={_('Help: Container Image Targets')}
        />
        <ListIcon
          page={ROUTES.ociImageTargets.url}
          title={_('Container Image Targets')}
        />
      </IconDivider>
      <IconDivider>
        <CreateIcon
          displayName={displayName}
          entity={entity}
          onClick={onCreate}
        />
        <CloneIcon
          displayName={displayName}
          entity={entity}
          onClick={onClone}
        />
        <EditIcon displayName={displayName} entity={entity} onClick={onEdit} />
        <TrashIcon
          displayName={displayName}
          entity={entity}
          onClick={onDelete}
        />
        <ExportIcon
          title={_('Export Container Image Target')}
          value={entity}
          onClick={onDownload}
        />
      </IconDivider>
    </Divider>
  );
};

export default ContainerImageTargetDetailsToolBarIcons;
