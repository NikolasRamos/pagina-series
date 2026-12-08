import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  base64ToBytes,
  bytesToBase64,
  createElectronStorage,
  getElectronStorage,
  type ElectronStorageBridge,
} from './electronStorage';

function bridgeWith(overrides: Partial<ElectronStorageBridge> = {}): ElectronStorageBridge {
  return {
    load: vi.fn().mockResolvedValue(null),
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

afterEach(() => {
  delete window.serielog;
});

describe('base64 de bytes', () => {
  it('hace round-trip con binarios grandes', () => {
    const bytes = new Uint8Array(70_000);

    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = index % 256;
    }

    const decoded = base64ToBytes(bytesToBase64(bytes));

    expect(decoded).toEqual(bytes);
  });

  it('mantiene el formato SQLite al decodificar', () => {
    const decoded = base64ToBytes(bytesToBase64(new TextEncoder().encode('SQLite format 3')));

    expect(new TextDecoder().decode(decoded)).toBe('SQLite format 3');
  });
});

describe('createElectronStorage', () => {
  it('devuelve null cuando todavía no existe el archivo', async () => {
    const storage = createElectronStorage(bridgeWith());

    await expect(storage.load()).resolves.toBeNull();
  });

  it('decodifica el archivo que entrega el proceso principal', async () => {
    const contents = new Uint8Array([83, 81, 76, 105, 116, 101]);
    const bridge = bridgeWith({ load: vi.fn().mockResolvedValue(bytesToBase64(contents)) });

    await expect(createElectronStorage(bridge).load()).resolves.toEqual(contents);
  });

  it('envía el archivo codificado al proceso principal al guardar', async () => {
    const bridge = bridgeWith();

    await createElectronStorage(bridge).save(new Uint8Array([1, 2, 3]));

    expect(bridge.save).toHaveBeenCalledWith(bytesToBase64(new Uint8Array([1, 2, 3])));
  });
});

describe('getElectronStorage', () => {
  it('devuelve null en un navegador sin bridge de Electron', () => {
    expect(getElectronStorage()).toBeNull();
  });

  it('usa el bridge expuesto por el preload cuando existe', async () => {
    const bridge = bridgeWith({ load: vi.fn().mockResolvedValue(bytesToBase64(new Uint8Array([9]))) });
    window.serielog = { platform: 'linux', storage: bridge };

    await expect(getElectronStorage()?.load()).resolves.toEqual(new Uint8Array([9]));
    expect(bridge.load).toHaveBeenCalledTimes(1);
  });
});
