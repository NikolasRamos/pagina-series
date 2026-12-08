import { describe, expect, it } from 'vitest';

import { createMemoryStorage, SCHEMA_MIGRATIONS } from './index';
import { openTestDatabase } from '../../test/services';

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
