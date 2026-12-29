/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import OciImageTarget from 'gmp/models/oci-image-target';
import {testModel} from 'gmp/models/testing';

describe('OciImageTarget model tests', () => {
  testModel(OciImageTarget, 'ociimagetarget');

  test('should use defaults', () => {
    const target = new OciImageTarget({id: 'test-id'});
    expect(target.id).toEqual('test-id');
    expect(target.name).toBeUndefined();
    expect(target.comment).toBeUndefined();
    expect(target.imageReferences).toEqual([]);
    expect(target.excludeImages).toEqual([]);
    expect(target.credential).toBeUndefined();
  });

  test('should parse defaults', () => {
    const target = OciImageTarget.fromElement({_id: 'test-id'});
    expect(target.id).toEqual('test-id');
    expect(target.name).toBeUndefined();
    expect(target.comment).toBeUndefined();
    expect(target.imageReferences).toEqual([]);
    expect(target.excludeImages).toEqual([]);
    expect(target.credential).toBeUndefined();
  });

  test('should parse imageReferences', () => {
    const target = OciImageTarget.fromElement({
      _id: 'test-id',
      image_references: 'img1,img2',
    });
    expect(target.imageReferences).toEqual(['img1', 'img2']);
  });

  test('should parse credential', () => {
    const credential = {_id: 'cred-1', name: 'Credential1'};
    const target = OciImageTarget.fromElement({_id: 'test-id', credential});
    expect(target.credential).toBeDefined();
    expect(target.credential?.id).toEqual('cred-1');
    expect(target.credential?.name).toEqual('Credential1');
  });

  test('should parse excludeImages', () => {
    const target = OciImageTarget.fromElement({
      _id: 'test-id',
      exclude_images: 'excl1,excl2',
    });
    expect(target.excludeImages).toEqual(['excl1', 'excl2']);
  });

  test('should ignore empty credential', () => {
    const target = OciImageTarget.fromElement({
      _id: 'test-id',
      credential: {_id: ''},
    });
    expect(target.credential).toBeUndefined();
  });

  test('should parse all fields together', () => {
    const target = OciImageTarget.fromElement({
      _id: 'test-id',
      image_references: 'imgA,imgB',
      exclude_images: 'exclA,exclB',
      credential: {_id: 'cred-2', name: 'Cred2'},
    });
    expect(target.imageReferences).toEqual(['imgA', 'imgB']);
    expect(target.excludeImages).toEqual(['exclA', 'exclB']);
    expect(target.credential?.id).toEqual('cred-2');
    expect(target.credential?.name).toEqual('Cred2');
  });
});
