/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type OciImageTarget from 'gmp/models/oci-image-target';
import BulletedList from 'web/components/layout/BulletedList';
import DetailsLink from 'web/components/link/DetailsLink';
import InfoTable from 'web/components/table/InfoTable';
import TableBody from 'web/components/table/TableBody';
import TableData, {TableDataAlignTop} from 'web/components/table/TableData';
import TableRow from 'web/components/table/TableRow';
import useTranslation from 'web/hooks/useTranslation';
import {renderYesNo} from 'web/utils/Render';

interface ContainerImageTargetDetailsProps {
  entity: OciImageTarget;
  links?: boolean;
}

const ContainerImageTargetDetails = ({
  entity,
  links = true,
}: ContainerImageTargetDetailsProps) => {
  const [_] = useTranslation();
  const {credential, excludeImages, imageReferences} = entity;

  return (
    <InfoTable size="full">
      <TableBody>
        <TableRow>
          <TableDataAlignTop>{_('Image References')}</TableDataAlignTop>
          <TableData>
            <BulletedList items={imageReferences} />
          </TableData>
        </TableRow>
        {excludeImages.length > 0 && (
          <TableRow>
            <TableDataAlignTop>{_('Exclude Images')}</TableDataAlignTop>
            <TableData>
              <BulletedList items={excludeImages} />
            </TableData>
          </TableRow>
        )}
        {credential && (
          <TableRow>
            <TableData>{_('Credential')}</TableData>
            <TableData>
              <DetailsLink
                id={credential.id ?? ''}
                textOnly={!links}
                type="credential"
              >
                {credential.name}
              </DetailsLink>
            </TableData>
          </TableRow>
        )}
        <TableRow>
          <TableData>{_('Reverse Lookup Only')}</TableData>
          <TableData>{renderYesNo(entity.reverseLookupOnly)}</TableData>
        </TableRow>
        <TableRow>
          <TableData>{_('Reverse Lookup Unify')}</TableData>
          <TableData>{renderYesNo(entity.reverseLookupUnify)}</TableData>
        </TableRow>
      </TableBody>
    </InfoTable>
  );
};

export default ContainerImageTargetDetails;
