import type { DatabaseStorage } from './types';

const DATABASE_NAME = 'serielog';
const STORE_NAME = 'files';
const FILE_KEY = 'database.sqlite';

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('Error de IndexedDB.'));
    };
  });
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error ?? new Error('No se pudo abrir IndexedDB.'));
    };
  });
}

/** Guarda el archivo SQLite en IndexedDB para que sobreviva recargas. */
export function createIndexedDbStorage(): DatabaseStorage {
  return {
    async load() {
      const db = await openIndexedDb();

      try {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const result = await requestToPromise(store.get(FILE_KEY));

        if (result instanceof Uint8Array) {
          return result;
        }

        if (result instanceof ArrayBuffer) {
          return new Uint8Array(result);
        }

        return null;
      } finally {
        db.close();
      }
    },

    async save(data) {
      const db = await openIndexedDb();

      try {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        await requestToPromise(store.put(new Uint8Array(data), FILE_KEY));
      } finally {
        db.close();
      }
    },
  };
}
