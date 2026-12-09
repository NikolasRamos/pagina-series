import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import initSqlJs from 'sql.js';
import { describe, expect, it } from 'vitest';

import { openTestDatabase } from '../../test/services';
import { createMemoryStorage, SCHEMA_MIGRATIONS } from './index';

describe('SqliteDatabase', () => {
  it('aplica el esquema y registra la versión', async () => {
    const db = await openTestDatabase();

    expect(
      db.queryOne("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'profiles'"),
    ).not.toBeNull();
    expect(db.queryOne('PRAGMA user_version')).toMatchObject({
      user_version: SCHEMA_MIGRATIONS.length,
    });
    db.close();
  });

  it('persiste las escrituras y las recupera al reabrir el mismo storage', async () => {
    const storage = createMemoryStorage();
    const first = await openTestDatabase(storage);
    await first.write((db) => {
      db.run('INSERT INTO app_state (key, value) VALUES (?, ?)', ['saludo', 'hola']);
    });
    first.close();

    const second = await openTestDatabase(storage);

    expect(second.queryOne('SELECT value FROM app_state WHERE key = ?', ['saludo'])).toMatchObject({
      value: 'hola',
    });
    second.close();
    await expect(storage.load()).resolves.not.toBeNull();
  });

  it('revierte toda la transacción si la escritura falla', async () => {
    const db = await openTestDatabase();

    await expect(
      db.write((raw) => {
        raw.run('INSERT INTO app_state (key, value) VALUES (?, ?)', ['temporal', 'x']);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(db.queryOne('SELECT value FROM app_state WHERE key = ?', ['temporal'])).toBeNull();
    db.close();
  });

  it('migra una base existente agregando favoritos y posiciones', async () => {
    const file = readFileSync(join(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm'));
    const wasmBinary = file.buffer.slice(
      file.byteOffset,
      file.byteOffset + file.byteLength,
    ) as ArrayBuffer;
    const SQL = await initSqlJs({ wasmBinary });
    const legacy = new SQL.Database();

    legacy.run(SCHEMA_MIGRATIONS[0] ?? '');
    legacy.run(
      `INSERT INTO profiles (id, name, created_at, updated_at)
       VALUES ('profile-1', 'Nikolas', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`,
    );
    legacy.run(
      `INSERT INTO media (
         id, profile_id, folder_id, source, source_id, type, title, poster_url, year,
         synopsis, seasons_json, progress_json, added_at, updated_at
       ) VALUES ('media-1', 'profile-1', NULL, 'tmdb', '1', 'serie', 'Uno', NULL, NULL, '', '[]', '[]',
         '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`,
    );
    legacy.run(
      `INSERT INTO media (
         id, profile_id, folder_id, source, source_id, type, title, poster_url, year,
         synopsis, seasons_json, progress_json, added_at, updated_at
       ) VALUES ('media-2', 'profile-1', NULL, 'tmdb', '2', 'serie', 'Dos', NULL, NULL, '', '[]', '[]',
         '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`,
    );
    legacy.run('PRAGMA user_version = 1');
    const bytes = legacy.export();
    legacy.close();

    const migrated = await openTestDatabase(createMemoryStorage(bytes));

    expect(migrated.query('SELECT id, is_favorite, position FROM media ORDER BY position')).toEqual([
      { id: 'media-1', is_favorite: 0, position: 0 },
      { id: 'media-2', is_favorite: 0, position: 1 },
    ]);
    expect(migrated.queryOne('PRAGMA user_version')).toMatchObject({
      user_version: SCHEMA_MIGRATIONS.length,
    });
    migrated.close();
  });

  it('habilita las claves foráneas', async () => {
    const db = await openTestDatabase();

    await expect(
      db.write((raw) => {
        raw.run('INSERT INTO folders (id, profile_id, name, created_at) VALUES (?, ?, ?, ?)', [
          'folder-x',
          'perfil-inexistente',
          'Carpeta',
          '2026-01-01T00:00:00.000Z',
        ]);
      }),
    ).rejects.toThrow();

    expect(db.queryOne('SELECT id FROM folders WHERE id = ?', ['folder-x'])).toBeNull();
    db.close();
  });
});
