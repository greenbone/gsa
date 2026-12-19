/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {render, screen} from 'web/testing';
import ResultDiff from 'web/pages/results/ResultDiff';

const diff = `
@@ -1,9 +1,14 @@
-Remote SSH server version: SSH-2.0-OpenSSH_7.6p1 Ubuntu-4
+Remote SSH server banner: SSH-2.0-OpenSSH_7.6p1 Ubuntu-4ubuntu0.3
 Remote SSH supported authentication: password,publickey
-Remote SSH banner: (not available)
+Remote SSH text/login banner: (not available)
+
+This is probably:
+
+- OpenSSH

 CPE: cpe:/a:openbsd:openssh:7.6p1

 Concluded from remote connection attempt with credentials:
-  Login: VulnScan
-  Password: VulnScan
+
+Login:    OpenVAS-VT
+Password: OpenVAS-VT
`;

describe('ResultDiff tests', () => {
  test('should render', () => {
    render(<ResultDiff>{diff}</ResultDiff>);
    const items = screen.getAllByTestId('result-diff-item');
    expect(items).toHaveLength(19);
    expect(items[0]).toHaveTextContent('@@ -1,9 +1,14 @@');
    expect(items[0]).toHaveStyle('color: rgb(102, 102, 102)');
    expect(items[1]).toHaveTextContent(
      '-Remote SSH server version: SSH-2.0-OpenSSH_7.6p1 Ubuntu-4',
    );
    expect(items[1]).toHaveStyle('background-color: rgb(253, 242, 242)');
    expect(items[1]).toHaveStyle('color: rgb(193, 44, 48)');
    expect(items[2]).toHaveTextContent(
      '+Remote SSH server banner: SSH-2.0-OpenSSH_7.6p1 Ubuntu-4ubuntu0.3',
    );
    expect(items[2]).toHaveStyle('background-color: rgb(169, 184, 255)');
    expect(items[2]).toHaveStyle('color: rgb(42, 58, 122)');
  });
});
