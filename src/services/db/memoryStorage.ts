import type { DatabaseStorage } from './types';

/** Storage en memoria: tests y entornos sin IndexedDB. */
export function createMemoryStorage(initial: Uint8Array | null = null): DatabaseStorage {
  let bytes: Uint8Array | null = initial === null ? null : new Uint8Array(initial);

  return {
    async load() {
      return bytes === null ? null : new Uint8Array(bytes);
    },
    async save(data) {
      bytes = new Uint8Array(data);
    },
  };
}
