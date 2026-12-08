import type { DatabaseStorage } from './types';

/** Bridge que `electron/preload.cjs` publica en `window.serielog`. */
export interface ElectronStorageBridge {
  load(): Promise<string | null>;
  save(data: string): Promise<void>;
}

export interface SerieLogBridge {
  platform: string;
  storage: ElectronStorageBridge;
}

declare global {
  interface Window {
    serielog?: SerieLogBridge;
  }
}

const CHUNK_SIZE = 0x2000;

/** Convierte bytes a base64 sin desbordar el stack en archivos grandes. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';

  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK_SIZE));
  }

  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

/**
 * Persistencia del archivo SQLite en escritorio: el renderer manda base64 por
 * IPC y el proceso principal escribe un archivo real en `userData`.
 */
export function createElectronStorage(bridge: ElectronStorageBridge): DatabaseStorage {
  return {
    async load() {
      const data = await bridge.load();
      return data === null ? null : base64ToBytes(data);
    },

    async save(data) {
      await bridge.save(bytesToBase64(data));
    },
  };
}

/** Devuelve el storage de Electron sólo cuando el preload lo expuso. */
export function getElectronStorage(): DatabaseStorage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const bridge = window.serielog?.storage;

  return bridge === undefined ? null : createElectronStorage(bridge);
}
