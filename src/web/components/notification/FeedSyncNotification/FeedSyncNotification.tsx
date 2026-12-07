/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import styled from 'styled-components';
import {isDefined} from 'gmp/utils/identity';
import ManualLink from 'web/components/link/ManualLink';
import {
  useFeedSyncStatus,
  useFeedSyncDialog,
} from 'web/components/notification/FeedSyncNotification/hooks';
import InfoPanel from 'web/components/panel/InfoPanel';
import useTranslation from 'web/hooks/useTranslation';

const NotificationWrapper = styled.div`
  padding-bottom: 20px;
`;

const FeedSyncNotification = () => {
  const [_] = useTranslation();
  useFeedSyncStatus();

  const [isFeedSyncDialogOpened, setIsFeedSyncDialogOpened, feedStatus] =
    useFeedSyncDialog();

  const handleCloseFeedSyncNotification = () => {
    setIsFeedSyncDialogOpened(false);
  };

  if (!isFeedSyncDialogOpened) return null;

  return (
    <NotificationWrapper>
      <InfoPanel
        heading={
          isDefined(feedStatus.error)
            ? _('Error fetching the feed')
            : _('Feed is currently syncing.')
        }
        isWarning={isDefined(feedStatus.error)}
        onCloseClick={handleCloseFeedSyncNotification}
      >
        {isDefined(feedStatus.error) ? (
          <p>
            {_(
              `There was an error fetching the feed. It will be retried in a few minutes.`,
            )}
          </p>
        ) : (
          <p>
            {/* Suricatoos: two versions of the sentence. The one whose end points
                to the manual of Greenbone is hidden by the theme
                ([data-sur-manual]), and the one without that end is shown, so the
                sentence is never cut in half. When Suricatoos has documentation of
                its own, the theme shows the first one again. */}
            <span data-sur-manual="">
              {_(
                `Please wait while the feed is syncing. Scans are not available during this time. For more information, visit the`,
              )}{' '}
              <ManualLink
                highlight="scan"
                page="scanning"
                title={_('Documentation')}
              >
                {_('Documentation')}
              </ManualLink>
              .
            </span>
            <span data-sur-sem-manual="">
              {_(
                'Please wait while the feed is syncing. Scans are not available during this time.',
              )}
            </span>
          </p>
        )}
      </InfoPanel>
    </NotificationWrapper>
  );
};

export default FeedSyncNotification;
