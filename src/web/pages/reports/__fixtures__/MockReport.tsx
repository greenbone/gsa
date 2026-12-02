/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import CollectionCounts from 'gmp/collection/collection-counts';
import {setLocale} from 'gmp/locale/lang';
import QueryFilter from 'gmp/models/filter/query-filter';
import Report from 'gmp/models/report';
import ReportHost from 'gmp/models/report/host';
import ReportOperatingSystem from 'gmp/models/report/os';
import {
  type PortElement,
  type ReportHostElement,
  type ReportResultElement,
  parseErrors,
} from 'gmp/models/report/parser';
import ReportPort from 'gmp/models/report/port';
import type ReportReport from 'gmp/models/report/report';
import ReportTLSCertificate, {
  type ReportTLSCertificateElement,
} from 'gmp/models/report/tls-certificate';
import {NO_VALUE, YES_VALUE} from 'gmp/parser';

setLocale('en');

// Task
const task1 = {
  _id: '314',
  name: 'foo',
  comment: 'bar',
  target: {_id: '159'},
};

// Results
const result1: ReportResultElement = {
  _id: '101',
  name: 'Result 1',
  creation_time: '2019-06-03T11:06:31Z',
  host: {__text: '123.456.78.910'},
  port: '80/tcp',
  nvt: {
    _oid: '201',
    type: 'nvt' as const,
    name: 'nvt1',
    tags: 'solution_type=Mitigation',
    refs: {ref: [{_type: 'cve', _id: 'CVE-2019-1234'}]},
  },
  threat: 'High',
  severity: 10.0,
  qod: {value: 80},
  detection: {
    result: {
      details: {
        detail: [{name: 'product', value: 'cpe:/a: 123'}],
      },
    },
  },
};

const result2: ReportResultElement = {
  _id: '102',
  name: 'Result 2',
  creation_time: '2019-06-03T11:06:31Z',
  host: {__text: '109.876.54.321'},
  port: '80/tcp',
  nvt: {
    _oid: '202',
    type: 'nvt' as const,
    name: 'nvt2',
    tags: 'solution_type=VendorFix',
    refs: {ref: [{_type: 'cve', _id: 'CVE-2019-5678'}]},
  },
  threat: 'Medium',
  severity: 5.0,
  qod: {value: 70},
  detection: {
    result: {
      details: {
        detail: [{name: 'product', value: 'cpe:/a: 456'}],
      },
    },
  },
};

const result3 = {
  _id: '103',
  name: 'Result 3',
  owner: {name: 'admin'},
  comment: 'Comment 3',
  creation_time: '2019-06-03T11:06:31Z',
  modification_time: '2019-06-03T11:06:31Z',
  host: {__text: '109.876.54.321'},
  port: '80/tcp',
  nvt: {
    _oid: '201',
    type: 'nvt' as const,
    name: 'nvt1',
    tags: 'solution_type=Mitigation',
    refs: {ref: [{_type: 'cve', _id: 'CVE-2019-1234'}]},
    solution: {
      _type: 'Mitigation',
    },
  },
  threat: 'Medium',
  severity: 5.0,
  qod: {value: 80},
};

// Hosts
export const host1: ReportHostElement = {
  ip: '123.456.78.910',
  asset: {_asset_id: '123'},
  start: '2019-06-03T11:00:22Z',
  end: '2019-06-03T11:15:14Z',
  port_count: {page: 10},
  result_count: {
    page: 50,
    high: {page: 14},
    medium: {page: 30},
    low: {page: 5},
    log: {page: 0},
    false_positive: {page: 1},
  },
  hostname: 'foo.bar',
  detail: [
    {name: 'best_os_cpe', value: 'cpe:/foo/bar'},
    {name: 'best_os_txt', value: 'Foo OS'},
    {name: 'App', value: 'cpe:/a: 123'},
    {name: 'App', value: 'cpe:/a: 789'},
    {name: 'App', value: 'cpe:/a: 101'},
    {name: 'cpe:/a: 123', value: 'ab'},
    {name: 'cpe:/a: 123', value: 'cd'},
    {name: 'traceroute', value: '1.1.1.1,2.2.2.2,3.3.3.3'},
    {name: 'hostname', value: 'foo.bar'},
    {name: 'Auth-SSH-Success'},
    {name: 'SSLInfo', value: '1234::123456'},
    {
      name: 'SSLDetails:123456',
      value:
        'issuer:CN=foo|serial:abcd|notBefore:20190130T201714|notAfter:20190801T201714',
    },
    {
      name: 'Closed CVE',
      value: 'CVE-2000-1234',
      source: {
        name: '201',
        description: 'This is a description',
      },
      extra: 10.0,
    },
  ],
};

export const host2: ReportHostElement = {
  ip: '109.876.54.321',
  start: '2019-06-03T11:15:14Z',
  end: '2019-06-03T11:31:23Z',
  port_count: {page: 15},
  result_count: {
    page: 40,
    high: {page: 5},
    medium: {page: 30},
    low: {page: 0},
    log: {page: 5},
    false_positive: {page: 0},
  },
  hostname: 'lorem.ipsum',
  detail: [
    {name: 'best_os_cpe', value: 'cpe:/lorem/ipsum'},
    {name: 'best_os_txt', value: 'Lorem OS'},
    {name: 'App', value: 'cpe:/a: 123'},
    {name: 'App', value: 'cpe:/a: 456'},
    {name: 'traceroute', value: '1.1.1.1,2.2.2.2'},
    {name: 'hostname', value: 'lorem.ipsum'},
    {name: 'Auth-SSH-Failure'},
    {name: 'SSLInfo', value: '5678::654321'},
    {
      name: 'SSLDetails:654321',
      value:
        'issuer:CN=bar|serial:dcba|notBefore:20190330T201714|notAfter:20191001T201714',
    },
    {
      name: 'Closed CVE',
      value: 'CVE-2000-5678',
      source: {
        name: '202',
        description: 'This is another description',
      },
      extra: 5.0,
    },
  ],
};

export const mockReportHosts = [
  ReportHost.fromElement({...host1, severity: 10.0}),
  ReportHost.fromElement({...host2, severity: 5.0}),
];

// Ports
const port1: PortElement = {
  host: '1.1.1.1',
  __text: '123/tcp',
  severity: 10.0,
  threat: 'High',
};
const port2: PortElement = {
  host: '2.2.2.2',
  __text: '456/tcp',
  severity: 5.0,
  threat: 'Medium',
};

// Errors
const error1 = {
  host: {
    __text: '123.456.78.910',
    asset: {_asset_id: '123'},
  },
  port: '123/tcp',
  description: 'This is an error.',
  nvt: {
    _oid: '314',
    name: 'NVT1',
  },
};

const error2 = {
  host: {
    __text: '109.876.54.321',
    asset: {_asset_id: '109'},
  },
  port: '456/tcp',
  description: 'This is another error.',
  nvt: {
    _oid: '159',
    name: 'NVT2',
  },
};

// TLS certificates
const tlsCertificate1: ReportTLSCertificateElement = {
  name: '57610B6A3C73866870678E638C7825743145B24',
  certificate: {
    __text: '66870678E638C7825743145B247554E0D92C94',
    _format: 'DER',
  },
  sha256_fingerprint: '57610B6A3C73866870678E638C78',
  md5_fingerprint: 'fa:a9:9d:f2:28:cc:2c:c0:80:16',
  activation_time: '2019-08-10T12:51:27Z',
  expiration_time: '2019-09-10T12:51:27Z',
  valid: YES_VALUE,
  subject_dn: 'CN=LoremIpsumSubject1 C=Dolor',
  issuer_dn: 'CN=LoremIpsumIssuer1 C=Dolor',
  serial: '00B49C541FF5A8E1D9',
  host: {ip: '192.168.9.90', hostname: 'foo.bar'},
  ports: {port: [4021, 4023]},
};

const tlsCertificate2: ReportTLSCertificateElement = {
  name: 'C137E9D559CC95ED130011FE4012DE56CAE2F8',
  certificate: {
    __text: 'MIICGTCCAYICCQDDh8Msu4YfXDANBgkqhkiG9w0B',
    _format: 'DER',
  },
  sha256_fingerprint: 'C137E9D559CC95ED130011FE4012',
  md5_fingerprint: '63:70:d6:65:17:32:01:66:9e:7d:c4',
  activation_time: 'unlimited',
  valid: NO_VALUE,
  subject_dn: 'CN=LoremIpsumSubject2 C=Dolor',
  issuer_dn: 'CN=LoremIpsumIssuer2 C=Dolor',
  serial: '00C387C32CBB861F5C',
  host: {ip: '191.164.9.93', hostname: ''},
  ports: {port: [8445, 5061]},
};

export const getMockReport = () => {
  const report = {
    _id: '1234',
    scan_run_status: 'Done',
    scan_start: '2019-06-03T11:00:22Z',
    scan_end: '2019-06-03T11:31:23Z',
    timestamp: '2019-06-03T11:00:22Z',
    timezone: 'UTC',
    timezone_abbrev: 'UTC',
    task: task1,
    closed_cves: {count: 0},
    vulns: {count: 0},
    apps: {count: 4},
    os: {count: 2},
    ssl_certs: {count: 2},
    result_count: {full: 3, filtered: 2},
    results: {result: [result1, result2, result3]},
    hosts: {count: 2},
    host: [host1, host2],
    tls_certificates: {
      tls_certificate: [tlsCertificate1, tlsCertificate2],
    },
    ports: {
      count: 2,
      port: [port1, port2],
    },
    errors: {
      count: 2,
      error: [error1, error2],
    },
  };

  const entity = Report.fromElement({
    report,
    creation_time: '2019-06-02T12:00:22Z',
    modification_time: '2019-06-03T11:00:22Z',
    name: '2019-06-03T11:00:22Z',
    owner: {name: 'admin'},
    _id: '1234',
  });

  const errorsCollection = parseErrors(report, QueryFilter.fromString());

  const os1 = new ReportOperatingSystem({
    id: 'cpe:/foo/bar',
    name: 'Foo OS',
    cpe: 'cpe:/foo/bar',
    severity: 10,
  });
  const os2 = new ReportOperatingSystem({
    id: 'cpe:/lorem/ipsum',
    name: 'Lorem OS',
    cpe: 'cpe:/lorem/ipsum',
    severity: 5,
  });
  const operatingsystemsCollection = {
    entities: [os1, os2],
    counts: new CollectionCounts({
      all: 2,
      filtered: 2,
      first: 1,
      rows: 2,
      length: 2,
    }),
    filter: QueryFilter.fromString(),
  };

  const cert1 = ReportTLSCertificate.fromElement(tlsCertificate1);
  const cert2 = ReportTLSCertificate.fromElement(tlsCertificate2);
  const tlsCertificatesCollection = {
    entities: [cert1, cert2],
    counts: new CollectionCounts({
      all: 2,
      filtered: 2,
      first: 1,
      rows: 2,
      length: 2,
    }),
    filter: QueryFilter.fromString(),
  };

  const resultsCollection = {
    entities: [],
    counts: new CollectionCounts({
      all: report.result_count?.full ?? 0,
      filtered: report.result_count?.filtered ?? 0,
      first: 1,
      rows: report.result_count?.filtered ?? 0,
      length: report.result_count?.filtered ?? 0,
    }),
    filter: QueryFilter.fromString(),
  };

  const portsCollection = {
    entities: [ReportPort.fromElement(port1), ReportPort.fromElement(port2)],
    counts: new CollectionCounts({
      all: report.ports?.count ?? 0,
      filtered: report.ports?.count ?? 0,
      first: 1,
      rows: report.ports?.count ?? 0,
      length: report.ports?.count ?? 0,
    }),
    filter: QueryFilter.fromString(),
  };

  const applicationsCollection = {
    entities: [],
    counts: new CollectionCounts({
      all: report.apps?.count ?? 0,
      filtered: report.apps?.count ?? 0,
      first: 1,
      rows: report.apps?.count ?? 0,
      length: report.apps?.count ?? 0,
    }),
    filter: QueryFilter.fromString(),
  };

  const cvesCollection = {
    entities: [],
    counts: new CollectionCounts({
      all: report.vulns?.count ?? 0,
      filtered: report.vulns?.count ?? 0,
      first: 1,
      rows: report.vulns?.count ?? 0,
      length: report.vulns?.count ?? 0,
    }),
    filter: QueryFilter.fromString(),
  };

  const closedCvesCollection = {
    entities: [],
    counts: new CollectionCounts({
      all: report.closed_cves?.count ?? 0,
      filtered: report.closed_cves?.count ?? 0,
      first: 1,
      rows: report.closed_cves?.count ?? 0,
      length: report.closed_cves?.count ?? 0,
    }),
    filter: QueryFilter.fromString(),
  };

  return {
    entity,
    report: entity.report as ReportReport,
    results: resultsCollection,
    hosts: mockReportHosts,
    ports: portsCollection,
    applications: applicationsCollection,
    operatingsystems: operatingsystemsCollection,
    cves: cvesCollection,
    closedCves: closedCvesCollection,
    tlsCertificates: tlsCertificatesCollection,
    errors: errorsCollection,
    task: entity.report?.task,
  };
};
