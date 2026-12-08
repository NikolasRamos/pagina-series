import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { AppServices } from '../services';
import { createBackupService } from '../services/backup';
import { SqliteDatabase, createMemoryStorage, type DatabaseStorage } from '../services/db';
import { createSqliteMediaRepository } from '../services/media';
import { createSqliteProfileService } from '../services/profiles';
import { createMockSearchService } from './searchService';

function loadWasmBinary(): ArrayBuffer {
  const file = readFileSync(join(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm'));

  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
}

export async function openTestDatabase(
  storage: DatabaseStorage = createMemoryStorage(),
): Promise<SqliteDatabase> {
  return SqliteDatabase.open({ storage, wasmBinary: loadWasmBinary() });
}

export interface TestServicesOptions {
  storage?: DatabaseStorage;
  now?: () => string;
}

export interface TestServices {
  services: AppServices;
  database: SqliteDatabase;
}

export async function createTestServices(options: TestServicesOptions = {}): Promise<TestServices> {
  const database = await openTestDatabase(options.storage);
  const now = options.now;
  const profiles = createSqliteProfileService(database, now === undefined ? {} : { now });
  const media = createSqliteMediaRepository(database, now === undefined ? {} : { now });
  const backup = createBackupService({
    database,
    profiles,
    media,
    ...(now === undefined ? {} : { now }),
  });
  const search = createMockSearchService();

  return {
    database,
    services: { profiles, media, backup, search },
  };
}
