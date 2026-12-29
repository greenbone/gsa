/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type OciImageTarget from 'gmp/models/oci-image-target';
import BulletedList from 'web/components/layout/BulletedList';
import Layout from 'web/components/layout/Layout';
import DetailsLink from 'web/components/link/DetailsLink';
import InfoTable from 'web/components/table/InfoTable';
import TableBody from 'web/components/table/TableBody';
import TableCol from 'web/components/table/TableCol';
import TableData, {TableDataAlignTop} from 'web/components/table/TableData';
import TableRow from 'web/components/table/TableRow';
import useTranslation from 'web/hooks/useTranslation';

interface ContainerImageTargetDetailsProps {
  entity: OciImageTarget;
  links?: boolean;
}

const ContainerImageTargetDetails = ({
  entity,
  links = true,
}: ContainerImageTargetDetailsProps) => {
  const [_] = useTranslation();
  const {comment, credential, excludeImages, imageReferences, name} = entity;

  return (
    <Layout flex="column">
      <InfoTable size="full">
        <colgroup>
          <TableCol width="15%" />
          <TableCol width="85%" />
        </colgroup>
        <TableBody>
          <TableRow>
            <TableData>{_('Name')}</TableData>
            <TableData>{name}</TableData>
          </TableRow>
          <TableRow>
            <TableData>{_('Comment')}</TableData>
            <TableData>{comment}</TableData>
          </TableRow>
          <TableRow>
            <TableDataAlignTop>{_('Image References')}</TableDataAlignTop>
            <TableData>
              <BulletedList wrap items={imageReferences} />
            </TableData>
          </TableRow>
          {excludeImages.length > 0 && (
            <TableRow>
              <TableDataAlignTop>{_('Exclude Images')}</TableDataAlignTop>
              <TableData>
                <BulletedList wrap items={excludeImages} />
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
        </TableBody>
      </InfoTable>
    </Layout>
  );
};

export default ContainerImageTargetDetails;
