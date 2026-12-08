import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';

import { createBackupService, type BackupService } from './backup';
import {
  SqliteDatabase,
  createIndexedDbStorage,
  getElectronStorage,
  type DatabaseStorage,
} from './db';
import { createSqliteMediaRepository, type MediaRepository } from './media';
import { createSqliteProfileService, type ProfileService } from './profiles';
import { createUnifiedSearchService, type MediaSearchService } from './search';

export interface AppServices {
  profiles: ProfileService;
  media: MediaRepository;
  backup: BackupService;
  search: MediaSearchService;
}

export interface CreateAppServicesOptions {
  storage?: DatabaseStorage;
  wasmBinary?: ArrayBuffer;
}

/** En escritorio usa el archivo SQLite vía IPC; en web, IndexedDB. */
export function createDefaultStorage(): DatabaseStorage {
  return getElectronStorage() ?? createIndexedDbStorage();
}

/**
 * Composition root: único lugar que conoce las implementaciones concretas.
 * Web persiste en IndexedDB; Electron reemplaza `storage` por un archivo vía IPC.
 */
export async function createAppServices(
  options: CreateAppServicesOptions = {},
): Promise<AppServices> {
  const database = await SqliteDatabase.open({
    storage: options.storage ?? createDefaultStorage(),
    ...(options.wasmBinary === undefined ? { locateFile: () => wasmUrl } : { wasmBinary: options.wasmBinary }),
  });

  const profiles = createSqliteProfileService(database);
  const media = createSqliteMediaRepository(database);
  const backup = createBackupService({ database, profiles, media });
  const search = createUnifiedSearchService({
    tmdbApiKey: import.meta.env.VITE_TMDB_API_KEY,
  });

  return { profiles, media, backup, search };
}
