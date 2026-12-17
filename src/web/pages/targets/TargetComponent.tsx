/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useState, useRef} from 'react';
import {type EntityActionData} from 'gmp/commands/entity';
import {
  type TargetCommandCreateParams,
  type TargetCommandSaveParams,
  type TargetExcludeSource,
  type TargetOrigin,
  type TargetSource,
} from 'gmp/commands/target';
import {type CredentialType} from 'gmp/models/credential';
import type Filter from 'gmp/models/filter';
import {type PortRange} from 'gmp/models/port-list';
import {
  type default as Target,
  type AliveTest,
  SCAN_CONFIG_DEFAULT,
} from 'gmp/models/target';
import {first} from 'gmp/utils/array';
import {isDefined} from 'gmp/utils/identity';
import useEntityDownload, {
  type OnDownloadedFunc,
} from 'web/entity/hooks/useEntityDownload';
import {useCreateCredential} from 'web/hooks/use-query/credential';
import {useCreatePortList} from 'web/hooks/use-query/port-list';
import {
  useCloneTarget,
  useCreateTarget,
  useDeleteTarget,
  useSaveTarget,
} from 'web/hooks/use-query/target';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import CredentialDialog, {
  type CredentialDialogState,
} from 'web/pages/credentials/CredentialDialog';
import PortListDialog, {
  type PortListDialogSaveData,
} from 'web/pages/portlists/PortListDialog';
import TargetDialog, {
  DEFAULT_PORT_LIST_ID,
  type NewCredentialData,
  type ReferenceCredentialId,
  type TargetDialogData,
} from 'web/pages/targets/TargetDialog';
import {UNSET_VALUE} from 'web/utils/Render';

interface OpenTargetDialogData {
  hosts?: string[];
  hostsCount?: number;
  hostsFilter?: Filter;
  source?: TargetOrigin;
  targetSource?: TargetSource;
  name?: string;
}

interface TargetComponentRenderProps {
  clone: (target: Target) => Promise<void>;
  create: (data?: OpenTargetDialogData) => void;
  delete: (target: Target) => Promise<void>;
  download: (entity: Target) => Promise<void>;
  edit: (target: Target, data?: OpenTargetDialogData) => Promise<void>;
}

interface TargetComponentProps {
  children: (props: TargetComponentRenderProps) => React.ReactNode;
  onCloned?: (data: EntityActionData) => void;
  onCloneError?: (error: Error) => void;
  onCreated?: (data: EntityActionData) => void;
  onCreateError?: (error: Error) => void;
  onDeleted?: () => void;
  onDeleteError?: (error: Error) => void;
  onDownloaded?: OnDownloadedFunc;
  onDownloadError?: (error: Error) => void;
  onSaved?: (data: EntityActionData) => void;
  onSaveError?: (error: Error) => void;
}

export const TARGET_RESOURCE_PROPERTIES_NAMES = [
  'portList',
  'smbCredential',
  'snmpCredential',
  'esxiCredential',
  'sshElevateCredential',
  'krb5Credential',
] as const;

const getDefaultResourceId = (value?: string | number) =>
  typeof value === 'string' && value !== '' && value !== UNSET_VALUE
    ? value
    : undefined;

const TargetComponent = ({
  children,
  onCloned,
  onCloneError,
  onCreated,
  onCreateError,
  onDeleted,
  onDeleteError,
  onDownloaded,
  onDownloadError,
  onSaved,
  onSaveError,
}: TargetComponentProps) => {
  const gmp = useGmp();
  const [_] = useTranslation();
  const idFieldRef = useRef<ReferenceCredentialId | undefined>(undefined);
  const targetDialogRequest = useRef(0);
  const [credentialsDialogVisible, setCredentialsDialogVisible] =
    useState(false);
  const [credentialsTitle, setCredentialsTitle] = useState('');
  const [credentialTypes, setCredentialTypes] = useState<CredentialType[]>([]);
  const [portListDialogVisible, setPortListDialogVisible] = useState(false);
  const [targetDialogVisible, setTargetDialogVisible] = useState(false);
  const [targetTitle, setTargetTitle] = useState('');
  const [targetDefaults, setTargetDefaults] = useState<{
    portListId?: string;
    snmpCredentialId?: string;
  }>();
  const [portListId, setPortListId] = useState<string | undefined>(
    DEFAULT_PORT_LIST_ID,
  );
  const [portListsTitle, setPortListsTitle] = useState('');
  const [port, setPort] = useState<number | undefined>(undefined);
  const [aliveTests, setAliveTests] = useState<AliveTest[]>([
    SCAN_CONFIG_DEFAULT,
  ]);
  const [allowSimultaneousIPs, setAllowSimultaneousIPs] =
    useState<boolean>(true);
  const [comment, setComment] = useState<string | undefined>(undefined);
  const [esxiCredentialId, setEsxiCredentialId] = useState<string | undefined>(
    undefined,
  );
  const [krb5CredentialId, setKrb5CredentialId] = useState<string | undefined>(
    undefined,
  );
  const [smbCredentialId, setSmbCredentialId] = useState<string | undefined>(
    undefined,
  );
  const [snmpCredentialId, setSnmpCredentialId] = useState<string | undefined>(
    undefined,
  );
  const [sshCredentialId, setSshCredentialId] = useState<string | undefined>(
    undefined,
  );
  const [sshElevateCredentialId, setSshElevateCredentialId] = useState<
    string | undefined
  >(undefined);
  const [name, setName] = useState<string | undefined>(undefined);
  const [inUse, setInUse] = useState<boolean>(false);
  const [excludeHosts, setExcludeHosts] = useState<string[]>([]);
  const [hosts, setHosts] = useState<string[]>([]);
  const [reverseLookupOnly, setReverseLookupOnly] = useState<
    boolean | undefined
  >(undefined);
  const [reverseLookupUnify, setReverseLookupUnify] = useState<
    boolean | undefined
  >(undefined);
  const [targetExcludeSource, setTargetExcludeSource] = useState<
    TargetExcludeSource | undefined
  >(undefined);
  const [targetSource, setTargetSource] = useState<TargetSource | undefined>(
    undefined,
  );
  const [targetOrigin, setTargetOrigin] = useState<TargetOrigin>();
  const [targetId, setTargetId] = useState<string | undefined>(undefined);
  const [hostsCount, setHostsCount] = useState<number | undefined>(undefined);
  const [hostsFilter, setHostsFilter] = useState<Filter | undefined>(undefined);

  const createPortListMutation = useCreatePortList();
  const createCredentialMutation = useCreateCredential();

  const openCredentialsDialog = ({
    idField,
    types,
    title,
  }: NewCredentialData) => {
    idFieldRef.current = idField;
    setCredentialsDialogVisible(true);
    setCredentialsTitle(title);
    setCredentialTypes(types);
  };

  const closeCredentialsDialog = () => {
    setCredentialsDialogVisible(false);
  };

  const handleCloseCredentialsDialog = () => {
    closeCredentialsDialog();
  };

  const openPortListDialog = () => {
    setPortListDialogVisible(true);
    setPortListsTitle(_('New Port List'));
  };

  const closePortListDialog = () => {
    setPortListDialogVisible(false);
  };

  const handleClosePortListDialog = () => {
    closePortListDialog();
  };

  const openTargetDialog = async (
    entity?: Target,
    {
      hosts: initialHosts,
      hostsCount,
      hostsFilter,
      source,
      targetSource,
      name,
    }: OpenTargetDialogData = {},
  ) => {
    const request = ++targetDialogRequest.current;
    if (isDefined(entity)) {
      setTargetDefaults(undefined);
      setPort(entity?.sshCredential?.port);
      setAliveTests(entity.aliveTests);
      setAllowSimultaneousIPs(entity.allowSimultaneousIPs);
      setComment(entity.comment);
      setTargetTitle(
        _('Edit Target {{- name}}', {name: entity.name as string}),
      );
      setEsxiCredentialId(entity.esxiCredential?.id);
      setKrb5CredentialId(entity.krb5Credential?.id);
      setSmbCredentialId(entity.smbCredential?.id);
      setSnmpCredentialId(entity.snmpCredential?.id);
      setSshCredentialId(entity.sshCredential?.id);
      setSshElevateCredentialId(entity.sshElevateCredential?.id);
      setPortListId(entity.portList?.id);
      setName(entity.name);
      setInUse(entity.isInUse());
      setExcludeHosts(entity.excludeHosts ?? []);
      setHosts(entity.hosts ?? []);
      setReverseLookupOnly(entity.reverseLookupOnly);
      setReverseLookupUnify(entity.reverseLookupUnify);
      setTargetSource('manual');
      setTargetExcludeSource('manual');
      setTargetId(entity.id);
    } else {
      setAliveTests([SCAN_CONFIG_DEFAULT]);
      setAllowSimultaneousIPs(true);
      setPort(undefined);
      setComment(undefined);
      setName(name);
      setTargetTitle(_('New Target'));
      setEsxiCredentialId(undefined);
      setKrb5CredentialId(undefined);
      setSmbCredentialId(undefined);
      setSnmpCredentialId(undefined);
      setSshCredentialId(undefined);
      setSshElevateCredentialId(undefined);
      setPortListId(undefined);
      setTargetDefaults(undefined);
      setInUse(false);
      setExcludeHosts([]);
      setHosts(initialHosts ?? []);
      setReverseLookupOnly(undefined);
      setReverseLookupUnify(undefined);
      setTargetSource(targetSource);
      setTargetExcludeSource(undefined);
      setTargetId(undefined);
    }
    setHostsCount(hostsCount);
    setHostsFilter(hostsFilter);
    setTargetOrigin(isDefined(entity) ? undefined : source);
    setTargetDialogVisible(true);

    if (!isDefined(entity)) {
      try {
        const {data: settings} = await gmp.user.currentSettings();
        if (request === targetDialogRequest.current) {
          setTargetDefaults({
            portListId: getDefaultResourceId(settings.defaultportlist?.value),
            snmpCredentialId: getDefaultResourceId(
              settings.defaultsnmpcredential?.value,
            ),
          });
        }
      } catch {
        // Keep the dialog's fallbacks when preferences cannot be loaded.
      }
    }
  };

  const openCreateTargetDialog = (data?: OpenTargetDialogData) => {
    void openTargetDialog(undefined, data);
  };

  const closeTargetDialog = () => {
    targetDialogRequest.current += 1;
    setTargetDialogVisible(false);
  };

  const handleCloseTargetDialog = () => {
    closeTargetDialog();
  };

  const handleCreateCredential = async (data: CredentialDialogState) => {
    const response = await createCredentialMutation.mutateAsync(data);
    const credentialId = response.id;
    closeCredentialsDialog();
    if (idFieldRef.current === 'sshElevateCredentialId') {
      setSshElevateCredentialId(credentialId);
    } else if (idFieldRef.current === 'sshCredentialId') {
      setSshCredentialId(credentialId);
    } else if (idFieldRef.current === 'smbCredentialId') {
      setSmbCredentialId(credentialId);
    } else if (idFieldRef.current === 'esxiCredentialId') {
      setEsxiCredentialId(credentialId);
    } else if (idFieldRef.current === 'snmpCredentialId') {
      setSnmpCredentialId(credentialId);
    } else if (idFieldRef.current === 'krb5CredentialId') {
      setKrb5CredentialId(credentialId);
    }
  };

  const handleCreatePortList = async (
    data: PortListDialogSaveData<PortRange>,
  ) => {
    const response = await createPortListMutation.mutateAsync(data);
    setPortListId(response.id);
    closePortListDialog();
  };

  const handlePortListChange = (portListId: string | undefined) => {
    setPortListId(portListId);
  };

  const handleSshCredentialChange = (sshCredentialId: string | undefined) => {
    sshCredentialId = sshCredentialId ?? UNSET_VALUE;

    setSshCredentialId(sshCredentialId);

    if (sshCredentialId === UNSET_VALUE) {
      setSshElevateCredentialId(UNSET_VALUE);
    }
  };

  const handleSshElevateCredentialChange = (
    sshElevateCredentialId: string | undefined,
  ) => {
    setSshElevateCredentialId(sshElevateCredentialId ?? UNSET_VALUE);
  };

  const handleSmbCredentialChange = (smbCredentialId: string | undefined) => {
    setSmbCredentialId(smbCredentialId ?? UNSET_VALUE);
  };

  const handleSnmpCredentialChange = (snmpCredentialId: string | undefined) => {
    setSnmpCredentialId(snmpCredentialId ?? UNSET_VALUE);
  };

  const handleEsxiCredentialChange = (esxiCredentialId: string | undefined) => {
    setEsxiCredentialId(esxiCredentialId ?? UNSET_VALUE);
  };

  const handleKrb5CredentialChange = (krb5CredentialId: string | undefined) => {
    setKrb5CredentialId(krb5CredentialId ?? UNSET_VALUE);
  };

  const cloneTargetMutation = useCloneTarget({
    onSuccess: onCloned,
    onError: onCloneError,
  });

  const cloneTarget = async (entity: Target) => {
    await cloneTargetMutation.mutateAsync({id: entity.id, name: entity.name});
  };

  const saveTargetMutation = useSaveTarget({
    onSuccess: onSaved,
    onError: onSaveError,
  });
  const saveTarget = async (data: TargetCommandSaveParams) => {
    await saveTargetMutation.mutateAsync(data);
  };

  const createTargetMutation = useCreateTarget({
    onSuccess: onCreated,
    onError: onCreateError,
  });
  const createTarget = async (data: TargetCommandCreateParams) => {
    await createTargetMutation.mutateAsync(data);
  };

  const deleteTargetMutation = useDeleteTarget({
    onSuccess: onDeleted,
    onError: onDeleteError,
  });

  const deleteTarget = async (entity: Target) => {
    await deleteTargetMutation.mutateAsync({id: entity.id, name: entity.name});
  };

  const handleSaveClick = async (data: TargetDialogData) => {
    const request = ++targetDialogRequest.current;
    const promise = isDefined(data.id)
      ? saveTarget(
          data.inUse
            ? {
                id: data.id as string,
                comment: data.comment,
                aliveTests: data.aliveTests,
                name: data.name,
              }
            : {
                ...data,
                id: data.id as string,
              },
        )
      : createTarget({
          ...data,
          ...(data.targetSource === 'manual' && isDefined(targetOrigin)
            ? {source: targetOrigin}
            : {}),
        });
    await promise;
    if (request === targetDialogRequest.current) closeTargetDialog();
  };

  const handleEntityDownload = useEntityDownload<Target>(
    entity => gmp.target.export(entity),
    {
      onDownloaded,
      onDownloadError,
    },
  );

  return (
    <>
      {/* oxlint-disable-next-line react/refs -- The dialog callbacks use the request ref only when invoked by an event. */}
      {children({
        clone: cloneTarget,
        create: openCreateTargetDialog,
        delete: deleteTarget,
        download: handleEntityDownload,
        edit: openTargetDialog,
      })}
      {targetDialogVisible && (
        <TargetDialog
          aliveTests={aliveTests}
          allowSimultaneousIPs={allowSimultaneousIPs}
          comment={comment}
          esxiCredentialId={esxiCredentialId}
          excludeHosts={excludeHosts}
          hosts={hosts}
          hostsCount={hostsCount}
          hostsFilter={hostsFilter}
          id={targetId}
          inUse={inUse}
          krb5CredentialId={krb5CredentialId}
          name={name}
          port={port}
          portListId={portListId}
          reverseLookupOnly={reverseLookupOnly}
          reverseLookupUnify={reverseLookupUnify}
          smbCredentialId={smbCredentialId}
          snmpCredentialId={snmpCredentialId}
          sshCredentialId={sshCredentialId}
          sshElevateCredentialId={sshElevateCredentialId}
          targetDefaults={targetDefaults}
          targetExcludeSource={targetExcludeSource}
          targetSource={targetSource}
          title={targetTitle}
          onClose={handleCloseTargetDialog}
          onEsxiCredentialChange={handleEsxiCredentialChange}
          onKrb5CredentialChange={handleKrb5CredentialChange}
          onNewCredentialsClick={openCredentialsDialog}
          onNewPortListClick={openPortListDialog}
          onPortListChange={handlePortListChange}
          onSave={handleSaveClick}
          onSmbCredentialChange={handleSmbCredentialChange}
          onSnmpCredentialChange={handleSnmpCredentialChange}
          onSshCredentialChange={handleSshCredentialChange}
          onSshElevateCredentialChange={handleSshElevateCredentialChange}
        />
      )}
      {credentialsDialogVisible && (
        <CredentialDialog
          credentialType={first(credentialTypes)}
          title={`${credentialsTitle}`}
          types={credentialTypes}
          onClose={handleCloseCredentialsDialog}
          onSave={handleCreateCredential}
        />
      )}
      {portListDialogVisible && (
        <PortListDialog
          title={portListsTitle}
          onClose={handleClosePortListDialog}
          onSave={handleCreatePortList}
        />
      )}
    </>
  );
};

export default TargetComponent;
