/** Ein Speicherstand in IndexedDB (BAU.md A9). Fehlt der Speicher, meldet `write` das als Fehler. */
const DATABASE = 'elmo-gothic';
const STORE = 'saves';
const SLOT = 'slot1';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = act(transaction.objectStore(STORE));
      // Erst mit dem Ende der Transaktion ist wirklich geschrieben.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function readSave(): Promise<string | null> {
  const value = await run<unknown>('readonly', (store) => store.get(SLOT));
  return typeof value === 'string' ? value : null;
}

export async function writeSave(text: string): Promise<void> {
  await run('readwrite', (store) => store.put(text, SLOT));
}

export async function removeSave(): Promise<void> {
  await run('readwrite', (store) => store.delete(SLOT));
}
