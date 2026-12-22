/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useState} from 'react';
import {type TargetExcludeSource, type TargetSource} from 'gmp/commands/target';
import {
  type default as Credential,
  type ALL_CREDENTIAL_TYPES,
  CREDENTIAL_STORE_KRB5_CREDENTIAL_TYPE,
  CREDENTIAL_STORE_SNMP_CREDENTIAL_TYPE,
  CREDENTIAL_STORE_USERNAME_PASSWORD_CREDENTIAL_TYPE,
  CREDENTIAL_STORE_USERNAME_SSH_KEY_CREDENTIAL_TYPE,
  snmp_credential_filter,
  ssh_credential_filter,
  ESXI_CREDENTIAL_TYPES,
  SMB_CREDENTIAL_TYPES,
  SNMP_CREDENTIAL_TYPES,
  SSH_CREDENTIAL_TYPES,
  USERNAME_PASSWORD_CREDENTIAL_TYPE,
  SSH_ELEVATE_CREDENTIAL_TYPES,
  KRB5_CREDENTIAL_TYPES,
  krb5CredentialFilter,
} from 'gmp/models/credential';
import type Filter from 'gmp/models/filter';
import PortList from 'gmp/models/port-list';
import {
  type AliveTest,
  ARP_PING,
  CONSIDER_ALIVE,
  HOST_DISCOVERY_IPV6,
  ICMP_PING,
  SCAN_CONFIG_DEFAULT,
  TCP_ACK,
  TCP_SYN,
} from 'gmp/models/target';
import {parseBoolean} from 'gmp/parser';
import {isDefined} from 'gmp/utils/identity';
import SaveDialog from 'web/components/dialog/SaveDialog';
import FileField from 'web/components/form/FileField';
import FormGroup from 'web/components/form/FormGroup';
import MultiSelect from 'web/components/form/MultiSelect';
import MultiValueTextField from 'web/components/form/MultiValueTextField';
import NumberField from 'web/components/form/NumberField';
import Radio from 'web/components/form/Radio';
import Select from 'web/components/form/Select';
import TextField from 'web/components/form/TextField';
import YesNoRadio from 'web/components/form/YesNoRadio';
import {InfoIcon, NewIcon} from 'web/components/icon';
import Row from 'web/components/layout/Row';
import {useGetAllCredentials} from 'web/hooks/use-query/credentials';
import {useGetAllPortLists} from 'web/hooks/use-query/port-lists';
import useCapabilities from 'web/hooks/useCapabilities';
import useFeatures from 'web/hooks/useFeatures';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import {
  type RenderSelectItemProps,
  renderSelectItems,
  UNSET_VALUE,
} from 'web/utils/Render';

type CredentialType = (typeof ALL_CREDENTIAL_TYPES)[number];

export type ReferenceCredentialId =
  | 'sshCredentialId'
  | 'sshElevateCredentialId'
  | 'smbCredentialId'
  | 'esxiCredentialId'
  | 'snmpCredentialId'
  | 'krb5CredentialId';

export interface NewCredentialData {
  idField: ReferenceCredentialId;
  title: string;
  types: CredentialType[];
}

interface TargetDialogValues {
  aliveTests: AliveTest[];
  esxiCredentialId?: string;
  id?: string;
  krb5CredentialId?: string;
  portListId: string;
  smbCredentialId?: string;
  snmpCredentialId?: string;
  sshCredentialId?: string;
  sshElevateCredentialId?: string;
}

interface TargetDialogDefaultValues {
  allowSimultaneousIPs: boolean;
  comment: string;
  excludeFile?: File;
  excludeHosts: string[];
  file?: File;
  hosts: string[];
  hostsCount?: number;
  hostsFilter?: Filter;
  inUse: boolean;
  name: string;
  port: number;
  reverseLookupOnly: boolean;
  reverseLookupUnify: boolean;
  targetExcludeSource: TargetExcludeSource;
  targetSource: TargetSource;
}

export type TargetDialogData = TargetDialogValues & TargetDialogDefaultValues;

interface TargetDialogProps {
  aliveTests?: AliveTest[];
  targetDefaults?: {portListId?: string; snmpCredentialId?: string};
  allowSimultaneousIPs?: boolean;
  comment?: string;
  esxiCredentialId?: string;
  excludeHosts?: string[];
  hosts?: string[];
  hostsCount?: number;
  hostsFilter?: Filter;
  id?: string;
  inUse?: boolean;
  name?: string;
  port?: number;
  portListId?: string;
  reverseLookupOnly?: boolean;
  reverseLookupUnify?: boolean;
  smbCredentialId?: string;
  snmpCredentialId?: string;
  sshCredentialId?: string;
  sshElevateCredentialId?: string;
  krb5CredentialId?: string;
  targetSource?: TargetSource;
  targetExcludeSource?: TargetExcludeSource;
  title?: string;
  onClose?: () => void;
  onEsxiCredentialChange?: (esxiCredentialId?: string) => void;
  onKrb5CredentialChange?: (krb5CredentialId?: string) => void;
  onNewCredentialsClick?: (data: NewCredentialData) => void;
  onNewPortListClick?: () => void;
  onPortListChange?: (portListId: string) => void;
  onSave?: (data: TargetDialogData) => void | Promise<void>;
  onSmbCredentialChange?: (smbCredentialId?: string) => void;
  onSnmpCredentialChange?: (snmpCredentialId?: string) => void;
  onSshCredentialChange?: (sshCredentialId?: string) => void;
  onSshElevateCredentialChange?: (sshElevateCredentialId?: string) => void;
}

export const DEFAULT_PORT = 22;

export const DEFAULT_PORT_LIST_ID = '33d0cd82-57c6-11e1-8ed1-406186ea4fc5'; // All IANA assigned TCP
export const DEFAULT_PORT_LIST_NAME = 'All IANA assigned TCP';

const DEFAULT_PORT_LISTS = [
  new PortList({
    id: DEFAULT_PORT_LIST_ID,
    name: DEFAULT_PORT_LIST_NAME,
  }),
];

const ALIVE_TESTS: AliveTest[] = [ICMP_PING, TCP_ACK, TCP_SYN, ARP_PING];
const ALIVE_TESTS_ITEMS = ALIVE_TESTS.map(value => ({value, label: value}));

const TargetDialog = ({
  aliveTests: initialAliveTests = [SCAN_CONFIG_DEFAULT],
  allowSimultaneousIPs = true,
  comment = '',
  esxiCredentialId,
  excludeHosts = [],
  hosts = [],
  hostsCount,
  hostsFilter,
  id,
  inUse = false,
  name,
  port = DEFAULT_PORT,
  portListId,
  reverseLookupOnly = false,
  reverseLookupUnify = false,
  smbCredentialId,
  snmpCredentialId,
  sshCredentialId,
  sshElevateCredentialId,
  krb5CredentialId,
  targetSource = 'manual',
  targetDefaults,
  targetExcludeSource = 'manual',
  title,
  onClose,
  onEsxiCredentialChange,
  onKrb5CredentialChange,
  onNewCredentialsClick,
  onNewPortListClick,
  onPortListChange,
  onSave,
  onSmbCredentialChange,
  onSnmpCredentialChange,
  onSshCredentialChange,
  onSshElevateCredentialChange,
}: TargetDialogProps) => {
  const [_] = useTranslation();
  const capabilities = useCapabilities();
  const features = useFeatures();
  const gmp = useGmp();
  const enableKrb5 = gmp.settings.enableKrb5;
  const hasPermissionToCreateCredential = capabilities.mayCreate('credential');
  const [aliveTests, setAliveTests] = useState<AliveTest[]>(initialAliveTests);
  const portListQuery = useGetAllPortLists();
  const credentialsQuery = useGetAllCredentials();

  const availablePortLists = portListQuery.data?.entities ?? [];
  const portLists = isDefined(id)
    ? (portListQuery.data?.entities ?? DEFAULT_PORT_LISTS)
    : availablePortLists;
  const credentials = credentialsQuery.data?.entities ?? [];

  // Feature flag configuration
  const isCredentialStoresEnabled = features.featureEnabled(
    'ENABLE_CREDENTIAL_STORES',
  );

  const isOpenvasdEnabled = features.featureEnabled('ENABLE_OPENVASD');

  /**
   * Mapping of credential types to their corresponding credential store types.
   * This centralized configuration makes it easier to manage which store types
   * are available for each credential category.
   */
  const CREDENTIAL_STORE_TYPES = {
    ssh: [
      CREDENTIAL_STORE_USERNAME_PASSWORD_CREDENTIAL_TYPE,
      CREDENTIAL_STORE_USERNAME_SSH_KEY_CREDENTIAL_TYPE,
    ] as CredentialType[],
    sshElevate: [
      CREDENTIAL_STORE_USERNAME_PASSWORD_CREDENTIAL_TYPE,
    ] as CredentialType[],
    smb: [
      CREDENTIAL_STORE_USERNAME_PASSWORD_CREDENTIAL_TYPE,
    ] as CredentialType[],
    esxi: [
      CREDENTIAL_STORE_USERNAME_PASSWORD_CREDENTIAL_TYPE,
    ] as CredentialType[],
    snmp: [CREDENTIAL_STORE_SNMP_CREDENTIAL_TYPE] as CredentialType[],
    krb5: [CREDENTIAL_STORE_KRB5_CREDENTIAL_TYPE] as CredentialType[],
  };

  name = name || _('Unnamed');
  title = title || _('New Target');

  /**
   * Returns credential types for new credential dialogs, including store types
   * when the credential stores feature is enabled.
   *
   * @param baseTypes - The base credential types (e.g., SSH_CREDENTIAL_TYPES)
   * @param storeKey - The key to look up store types in CREDENTIAL_STORE_TYPES
   * @returns Combined array of base and store credential types
   */
  const getCredentialTypesForNewCredential = (
    baseTypes: CredentialType[],
    storeKey: keyof typeof CREDENTIAL_STORE_TYPES,
  ): CredentialType[] => {
    if (!isCredentialStoresEnabled) {
      return baseTypes;
    }
    return [...baseTypes, ...CREDENTIAL_STORE_TYPES[storeKey]];
  };

  /**
   * Returns credentials with credential store support when the feature is enabled.
   * Filters existing credentials to include those matching the store types.
   *
   * @param baseCredentials - Filtered credentials of the base type
   * @param storeKey - The key to look up store types in CREDENTIAL_STORE_TYPES
   * @returns Combined array of base and store credentials
   */
  const getCredentialsWithStoreSupport = (
    baseCredentials: Credential[],
    storeKey: keyof typeof CREDENTIAL_STORE_TYPES,
  ): Credential[] => {
    if (!isCredentialStoresEnabled) {
      return baseCredentials;
    }
    const storeCredentials = credentials.filter(value =>
      CREDENTIAL_STORE_TYPES[storeKey].includes(
        value.credentialType as CredentialType,
      ),
    );
    return [...baseCredentials, ...storeCredentials];
  };

  const NEW_SSH: NewCredentialData = {
    idField: 'sshCredentialId',
    types: getCredentialTypesForNewCredential(
      SSH_CREDENTIAL_TYPES as CredentialType[],
      'ssh',
    ),
    title: _('Create new SSH credential'),
  };

  const NEW_SSH_ELEVATE: NewCredentialData = {
    idField: 'sshElevateCredentialId',
    types: getCredentialTypesForNewCredential(
      SSH_ELEVATE_CREDENTIAL_TYPES as CredentialType[],
      'sshElevate',
    ),
    title: _('Create new SSH elevate credential'),
  };

  const NEW_SMB: NewCredentialData = {
    idField: 'smbCredentialId',
    title: _('Create new SMB credential'),
    types: getCredentialTypesForNewCredential(
      SMB_CREDENTIAL_TYPES as CredentialType[],
      'smb',
    ),
  };

  const NEW_ESXI: NewCredentialData = {
    idField: 'esxiCredentialId',
    title: _('Create new ESXi credential'),
    types: getCredentialTypesForNewCredential(
      ESXI_CREDENTIAL_TYPES as CredentialType[],
      'esxi',
    ),
  };

  const NEW_SNMP: NewCredentialData = {
    idField: 'snmpCredentialId',
    title: _('Create new SNMP credential'),
    types: getCredentialTypesForNewCredential(
      SNMP_CREDENTIAL_TYPES as CredentialType[],
      'snmp',
    ),
  };

  const NEW_KRB5: NewCredentialData = {
    idField: 'krb5CredentialId',
    title: _('Create new Kerberos credential'),
    types: getCredentialTypesForNewCredential(
      KRB5_CREDENTIAL_TYPES as CredentialType[],
      'krb5',
    ),
  };

  const baseSshCredentials = credentials.filter(
    value =>
      ssh_credential_filter(value) && value.id !== sshElevateCredentialId,
  );
  const sshCredentials = getCredentialsWithStoreSupport(
    baseSshCredentials,
    'ssh',
  );

  // filter out ssh_elevate_credential_id. If ssh_elevate_credential_id is UNSET_VALUE, this is ok. Because the Select will add back the UNSET_VALUE
  const baseUpCredentials = credentials.filter(
    value => value.credentialType === USERNAME_PASSWORD_CREDENTIAL_TYPE,
  );
  const upCredentials = getCredentialsWithStoreSupport(
    baseUpCredentials,
    'smb',
  );

  const elevateUpCredentials = upCredentials.filter(
    value => value.id !== sshCredentialId,
  );

  const baseSnmpCredentials = credentials.filter(snmp_credential_filter);
  const snmpCredentials = getCredentialsWithStoreSupport(
    baseSnmpCredentials,
    'snmp',
  );

  const baseKrb5Credentials = credentials.filter(krb5CredentialFilter);
  const krb5Credentials = getCredentialsWithStoreSupport(
    baseKrb5Credentials,
    'krb5',
  );

  const canBrowsePortLists = capabilities.mayAccess('portlist');
  const validatePortList = !isDefined(id) && canBrowsePortLists;
  const savedPortListId = targetDefaults?.portListId;
  const savedSnmpId = capabilities.mayAccess('credential')
    ? targetDefaults?.snmpCredentialId
    : undefined;
  const selectedPortListId =
    portListId ??
    (validatePortList
      ? (availablePortLists.find(list => list.id === savedPortListId)?.id ??
        availablePortLists.find(list => list.id === DEFAULT_PORT_LIST_ID)?.id ??
        '')
      : DEFAULT_PORT_LIST_ID);
  const selectedSnmpId =
    snmpCredentialId ??
    (snmpCredentials.some(credential => credential.id === savedSnmpId)
      ? savedSnmpId
      : undefined);
  const handleSave = (values: TargetDialogData) => {
    if (
      validatePortList &&
      !availablePortLists.some(list => list.id === values.portListId)
    ) {
      return Promise.reject(
        new Error(
          availablePortLists.length === 0
            ? _('No port lists available')
            : _('Please select a port list.'),
        ),
      );
    }
    return onSave?.(values);
  };

  const handleCustomAliveTestsChange = (values: string[]) => {
    setAliveTests(values as AliveTest[]);
  };

  const handleBaseAliveTestsChange = (value: string) => {
    if (value === 'custom') {
      setAliveTests([]);
    } else {
      setAliveTests([value as AliveTest]);
    }
  };
  return (
    <SaveDialog<TargetDialogValues, TargetDialogDefaultValues>
      defaultValues={{
        allowSimultaneousIPs,
        comment,
        excludeHosts,
        hosts,
        hostsCount,
        hostsFilter,
        inUse,
        name,
        port,
        reverseLookupOnly,
        reverseLookupUnify,
        targetExcludeSource,
        targetSource,
      }}
      isLoading={validatePortList && !portListId && portListQuery.isLoading}
      title={title}
      values={{
        aliveTests,
        esxiCredentialId,
        id,
        krb5CredentialId,
        portListId: selectedPortListId,
        smbCredentialId,
        snmpCredentialId: selectedSnmpId,
        sshCredentialId,
        sshElevateCredentialId,
      }}
      onClose={onClose}
      onSave={handleSave}
    >
      {({values: state, onValueChange}) => {
        return (
          <>
            <FormGroup title={_('Name')}>
              <TextField
                grow="1"
                name="name"
                value={state.name}
                onChange={onValueChange}
              />
            </FormGroup>

            <FormGroup title={_('Comment')}>
              <TextField
                name="comment"
                value={state.comment}
                onChange={onValueChange}
              />
            </FormGroup>

            <FormGroup title={_('Hosts')}>
              <Row>
                <Radio
                  checked={state.targetSource === 'manual'}
                  disabled={inUse}
                  name="targetSource"
                  title={_('Manual')}
                  value="manual"
                  onChange={onValueChange}
                />
                <MultiValueTextField
                  color="gray"
                  disabled={inUse || state.targetSource !== 'manual'}
                  grow="1"
                  name="hosts"
                  value={state.hosts}
                  onChange={onValueChange}
                />
              </Row>
              <Row>
                <Radio
                  checked={state.targetSource === 'file'}
                  disabled={inUse}
                  name="targetSource"
                  title={_('From file')}
                  value="file"
                  onChange={onValueChange}
                />
                <FileField
                  disabled={inUse || state.targetSource !== 'file'}
                  grow="1"
                  name="file"
                  value={state.file}
                  onChange={
                    onValueChange as (value?: File, name?: string) => void
                  }
                />

                {state.hostsCount && (
                  <Radio
                    checked={state.targetSource === 'asset_hosts'}
                    disabled={inUse}
                    name="targetSource"
                    title={_('From host assets ({{count}} hosts)', {
                      count: state.hostsCount,
                    })}
                    value="asset_hosts"
                    onChange={onValueChange}
                  />
                )}
              </Row>
            </FormGroup>

            <FormGroup title={_('Exclude Hosts')}>
              <Row>
                <Radio
                  checked={state.targetExcludeSource === 'manual'}
                  disabled={inUse}
                  name="targetExcludeSource"
                  title={_('Manual')}
                  value="manual"
                  onChange={onValueChange}
                />
                <MultiValueTextField
                  color="gray"
                  disabled={inUse || state.targetExcludeSource !== 'manual'}
                  grow="1"
                  name="excludeHosts"
                  value={state.excludeHosts}
                  onChange={onValueChange}
                />
              </Row>
              <Row>
                <Radio
                  checked={state.targetExcludeSource === 'file'}
                  disabled={inUse}
                  name="targetExcludeSource"
                  title={_('From file')}
                  value="file"
                  onChange={onValueChange}
                />
                <FileField
                  disabled={inUse || state.targetExcludeSource !== 'file'}
                  grow="1"
                  name="excludeFile"
                  value={state.excludeFile}
                  onChange={
                    onValueChange as (value?: File, name?: string) => void
                  }
                />
              </Row>
            </FormGroup>

            <FormGroup
              title={_('Allow simultaneous scanning via multiple IPs')}
            >
              <YesNoRadio<boolean>
                convert={parseBoolean}
                disabled={inUse}
                name="allowSimultaneousIPs"
                noValue={false}
                value={state.allowSimultaneousIPs}
                yesValue={true}
                onChange={onValueChange}
              />
            </FormGroup>

            {canBrowsePortLists && (
              <FormGroup direction="row" title={_('Port List')}>
                <Select
                  disabled={inUse}
                  grow="1"
                  isLoading={portListQuery.isLoading}
                  items={renderSelectItems(
                    portLists as RenderSelectItemProps[],
                  )}
                  name="portListId"
                  value={state.portListId}
                  onChange={onPortListChange}
                />
                {!inUse && capabilities.mayCreate('portlist') && (
                  <NewIcon
                    title={_('Create a new port list')}
                    onClick={onNewPortListClick}
                  />
                )}
              </FormGroup>
            )}

            <FormGroup title={_('Alive Test')}>
              <Row>
                <Radio
                  checked={
                    aliveTests.length === 1 &&
                    aliveTests[0] === SCAN_CONFIG_DEFAULT
                  }
                  name="baseAliveTests"
                  title={_('Use Scan Config Default')}
                  value={SCAN_CONFIG_DEFAULT}
                  onChange={handleBaseAliveTestsChange}
                />
                <Radio
                  checked={
                    aliveTests.length === 1 && aliveTests[0] === CONSIDER_ALIVE
                  }
                  name="baseAliveTests"
                  title={_('Consider Hosts as Alive')}
                  value={CONSIDER_ALIVE}
                  onChange={handleBaseAliveTestsChange}
                />

                {isOpenvasdEnabled && (
                  <Radio
                    checked={
                      aliveTests.length === 1 &&
                      aliveTests[0] === HOST_DISCOVERY_IPV6
                    }
                    name="baseAliveTests"
                    title={_('Host Discovery IPv6')}
                    value={HOST_DISCOVERY_IPV6}
                    onChange={handleBaseAliveTestsChange}
                  />
                )}

                <Radio
                  checked={
                    aliveTests.length > 1 ||
                    (aliveTests[0] !== SCAN_CONFIG_DEFAULT &&
                      aliveTests[0] !== CONSIDER_ALIVE &&
                      aliveTests[0] !== HOST_DISCOVERY_IPV6)
                  }
                  name="baseAliveTests"
                  title={_('Custom')}
                  value="custom"
                  onChange={handleBaseAliveTestsChange}
                />
              </Row>
              <MultiSelect
                disabled={
                  aliveTests.length === 1 &&
                  (aliveTests[0] === SCAN_CONFIG_DEFAULT ||
                    aliveTests[0] === CONSIDER_ALIVE ||
                    aliveTests[0] === HOST_DISCOVERY_IPV6)
                }
                items={ALIVE_TESTS_ITEMS}
                name="aliveTests"
                value={aliveTests.filter(
                  value =>
                    value !== SCAN_CONFIG_DEFAULT &&
                    value !== CONSIDER_ALIVE &&
                    value !== HOST_DISCOVERY_IPV6,
                )}
                onChange={handleCustomAliveTestsChange}
              />
            </FormGroup>

            {capabilities.mayAccess('credential') && (
              <h4>{_('Credentials for authenticated checks')}</h4>
            )}

            {capabilities.mayAccess('credential') && (
              <FormGroup title={_('SSH')}>
                <Row>
                  <Select<string | undefined>
                    allowDeselect
                    clearable={
                      isDefined(state.sshCredentialId) &&
                      state.sshCredentialId !== UNSET_VALUE
                    }
                    disabled={inUse}
                    grow="1"
                    items={renderSelectItems(
                      sshCredentials as RenderSelectItemProps[],
                    )}
                    name="sshCredentialId"
                    placeholder={_('Select a Credential')}
                    value={state.sshCredentialId}
                    onChange={onSshCredentialChange}
                  />
                  {_('on port')}
                  <NumberField
                    disabled={inUse}
                    name="port"
                    value={state.port}
                    onChange={onValueChange}
                  />
                  {!inUse && (
                    <NewIcon<NewCredentialData>
                      data-testid="new-icon-ssh"
                      title={_('Create a new credential')}
                      value={NEW_SSH}
                      onClick={
                        onNewCredentialsClick as (
                          value?: NewCredentialData,
                        ) => void
                      }
                    />
                  )}
                </Row>
                {isDefined(state.sshCredentialId) &&
                  state.sshCredentialId !== UNSET_VALUE && (
                    <Row>
                      <InfoIcon
                        title={_(
                          'This feature is experimental and may ' +
                            'not work reliable under all circumstances.',
                        )}
                      />
                      <span>{_('Elevate privileges')}</span>
                      <Select<string | undefined>
                        allowDeselect
                        clearable={
                          isDefined(state.sshElevateCredentialId) &&
                          state.sshElevateCredentialId !== UNSET_VALUE
                        }
                        disabled={inUse}
                        grow="1"
                        items={renderSelectItems(
                          elevateUpCredentials as RenderSelectItemProps[],
                        )}
                        name="sshElevateCredentialId"
                        placeholder={_('Select a Credential')}
                        value={state.sshElevateCredentialId}
                        onChange={onSshElevateCredentialChange}
                      />
                      {!inUse && (
                        <NewIcon<NewCredentialData>
                          title={_('Create a new credential')}
                          value={NEW_SSH_ELEVATE}
                          onClick={
                            onNewCredentialsClick as (
                              value?: NewCredentialData,
                            ) => void
                          }
                        />
                      )}
                    </Row>
                  )}
              </FormGroup>
            )}

            {enableKrb5 && capabilities.mayAccess('credential') && (
              <FormGroup direction="row" title={_('SMB (Kerberos)')}>
                <Select<string | undefined>
                  allowDeselect
                  clearable={
                    isDefined(state.krb5CredentialId) &&
                    state.krb5CredentialId !== UNSET_VALUE
                  }
                  data-testid="krb5-credential-select"
                  disabled={
                    inUse ||
                    (isDefined(state.smbCredentialId) &&
                      state.smbCredentialId !== UNSET_VALUE)
                  }
                  grow="1"
                  items={renderSelectItems(
                    krb5Credentials as RenderSelectItemProps[],
                  )}
                  name="krb5CredentialId"
                  placeholder={_('Select a Credential')}
                  value={state.krb5CredentialId}
                  onChange={onKrb5CredentialChange}
                />
                {!inUse && hasPermissionToCreateCredential && (
                  <NewIcon<NewCredentialData>
                    title={_('Create a new credential')}
                    value={NEW_KRB5}
                    onClick={
                      onNewCredentialsClick as (
                        value?: NewCredentialData,
                      ) => void
                    }
                  />
                )}
              </FormGroup>
            )}

            {capabilities.mayAccess('credential') && (
              <FormGroup direction="row" title={_('SMB (NTLM)')}>
                <Select<string | undefined>
                  allowDeselect
                  clearable={
                    isDefined(state.smbCredentialId) &&
                    state.smbCredentialId !== UNSET_VALUE
                  }
                  data-testid="smb-credential-select"
                  disabled={
                    inUse ||
                    (isDefined(state.krb5CredentialId) &&
                      state.krb5CredentialId !== UNSET_VALUE)
                  }
                  grow="1"
                  items={renderSelectItems(
                    upCredentials as RenderSelectItemProps[],
                  )}
                  name="smbCredentialId"
                  placeholder={_('Select a Credential')}
                  value={state.smbCredentialId}
                  onChange={onSmbCredentialChange}
                />
                {!inUse && hasPermissionToCreateCredential && (
                  <NewIcon<NewCredentialData>
                    data-testid="new-icon-smb"
                    title={_('Create a new credential')}
                    value={NEW_SMB}
                    onClick={
                      onNewCredentialsClick as (
                        value?: NewCredentialData,
                      ) => void
                    }
                  />
                )}
              </FormGroup>
            )}

            {capabilities.mayAccess('credential') && (
              <FormGroup direction="row" title={_('ESXi')}>
                <Select<string | undefined>
                  allowDeselect
                  clearable={
                    isDefined(state.esxiCredentialId) &&
                    state.esxiCredentialId !== UNSET_VALUE
                  }
                  disabled={inUse}
                  grow="1"
                  items={renderSelectItems(
                    upCredentials as RenderSelectItemProps[],
                  )}
                  name="esxiCredentialId"
                  placeholder={_('Select a Credential')}
                  value={state.esxiCredentialId}
                  onChange={onEsxiCredentialChange}
                />
                {!inUse && hasPermissionToCreateCredential && (
                  <NewIcon<NewCredentialData>
                    data-testid="new-icon-esxi"
                    title={_('Create a new credential')}
                    value={NEW_ESXI}
                    onClick={
                      onNewCredentialsClick as (
                        value?: NewCredentialData,
                      ) => void
                    }
                  />
                )}
              </FormGroup>
            )}

            {capabilities.mayAccess('credential') && (
              <FormGroup direction="row" title={_('SNMP')}>
                <Select<string | undefined>
                  allowDeselect
                  clearable={
                    isDefined(state.snmpCredentialId) &&
                    state.snmpCredentialId !== UNSET_VALUE
                  }
                  disabled={inUse}
                  grow="1"
                  items={renderSelectItems(
                    snmpCredentials as RenderSelectItemProps[],
                  )}
                  name="snmpCredentialId"
                  placeholder={_('Select a Credential')}
                  value={state.snmpCredentialId}
                  onChange={onSnmpCredentialChange}
                />
                {!inUse && hasPermissionToCreateCredential && (
                  <NewIcon<NewCredentialData>
                    data-testid="new-icon-snmp"
                    title={_('Create a new credential')}
                    value={NEW_SNMP}
                    onClick={
                      onNewCredentialsClick as (
                        value?: NewCredentialData,
                      ) => void
                    }
                  />
                )}
              </FormGroup>
            )}

            <FormGroup title={_('Reverse Lookup Only')}>
              <YesNoRadio<boolean>
                convert={parseBoolean}
                disabled={inUse}
                name="reverseLookupOnly"
                noValue={false}
                value={state.reverseLookupOnly}
                yesValue={true}
                onChange={onValueChange}
              />
            </FormGroup>

            <FormGroup title={_('Reverse Lookup Unify')}>
              <YesNoRadio<boolean>
                convert={parseBoolean}
                disabled={inUse}
                name="reverseLookupUnify"
                noValue={false}
                value={state.reverseLookupUnify}
                yesValue={true}
                onChange={onValueChange}
              />
            </FormGroup>
          </>
        );
      }}
    </SaveDialog>
  );
};

export default TargetDialog;
