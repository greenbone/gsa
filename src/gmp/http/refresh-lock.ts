/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

const storeName = 'refresh';

/**
 * An IndexedDB write transaction gives tabs an exclusive lock on origins
 * where Web Locks are unavailable, including remote HTTP installations.
 */
export const runWithRefreshLock = async (refresh: () => Promise<void>) => {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = globalThis.indexedDB.open('gsa-token-refresh', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  try {
    const transaction = database.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const transactionDone = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });

    let finished = false;
    const operation = new Promise<void>(start => {
      // A pending request keeps the transaction open during the HTTP call.
      const keepAlive = () => {
        if (!finished) {
          store.count().onsuccess = keepAlive;
        }
      };
      store.count().onsuccess = () => {
        start();
        keepAlive();
      };
    })
      .then(refresh)
      .finally(() => {
        finished = true;
      });

    await Promise.all([operation, transactionDone]);
  } finally {
    database.close();
  }
};
