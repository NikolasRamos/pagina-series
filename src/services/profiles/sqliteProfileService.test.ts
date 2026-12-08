import { beforeEach, describe, expect, it } from 'vitest';

import { createMemoryStorage, type SqliteDatabase } from '../db';
import { createSqliteMediaRepository } from '../media';
import { makeMediaDraft } from '../../test/factories';
import { openTestDatabase } from '../../test/services';
import { createSqliteProfileService } from './sqliteProfileService';
import { ProfileError, type ProfileService } from './types';

function deterministicNow(): () => string {
  let tick = 0;
  return () => `2026-01-01T00:00:${String(tick++).padStart(2, '0')}.000Z`;
}

async function expectProfileError(
  promise: Promise<unknown>,
  code: ProfileError['code'],
): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

describe('sqliteProfileService', () => {
  let database: SqliteDatabase;
  let service: ProfileService;

  beforeEach(async () => {
    database = await openTestDatabase();
    service = createSqliteProfileService(database, { now: deterministicNow() });
  });

  it('arranca sin perfiles ni perfil activo', async () => {
    await expect(service.listProfiles()).resolves.toEqual([]);
    await expect(service.getActiveProfile()).resolves.toBeNull();
  });

  it('crea un perfil, normaliza el nombre y lo deja activo', async () => {
    const profile = await service.createProfile({ name: '  Nikolas   Ramos ' });

    expect(profile).toMatchObject({ name: 'Nikolas Ramos' });
    expect(profile.id).toBeTruthy();
    await expect(service.listProfiles()).resolves.toEqual([profile]);
    await expect(service.getActiveProfile()).resolves.toEqual(profile);
  });

  it('rechaza nombres vacíos', async () => {
    await expectProfileError(service.createProfile({ name: '   ' }), 'INVALID_INPUT');
  });

  it('rechaza perfiles duplicados sin distinguir mayúsculas', async () => {
    await service.createProfile({ name: 'Nikolas' });

    await expectProfileError(service.createProfile({ name: 'nikolas' }), 'DUPLICATE');
  });

  it('permite varios perfiles y cambiar el activo', async () => {
    const first = await service.createProfile({ name: 'Nikolas' });
    const second = await service.createProfile({ name: 'Ana' });

    await expect(service.getActiveProfile()).resolves.toEqual(second);
    await expect(service.setActiveProfile(first.id)).resolves.toEqual(first);
    await expect(service.getActiveProfile()).resolves.toEqual(first);
  });

  it('no permite activar un perfil inexistente', async () => {
    await expectProfileError(service.setActiveProfile('nope'), 'NOT_FOUND');
  });

  it('renombra un perfil y actualiza la fecha', async () => {
    const profile = await service.createProfile({ name: 'Nikolas' });

    const renamed = await service.renameProfile(profile.id, '  Nikolas R.  ');

    expect(renamed.name).toBe('Nikolas R.');
    expect(renamed.updatedAt >= profile.updatedAt).toBe(true);
  });

  it('rechaza renombrar a un nombre ya usado', async () => {
    const first = await service.createProfile({ name: 'Nikolas' });
    await service.createProfile({ name: 'Ana' });

    await expectProfileError(service.renameProfile(first.id, 'ana'), 'DUPLICATE');
  });

  it('rechaza renombrar o borrar un perfil inexistente', async () => {
    await expectProfileError(service.renameProfile('nope', 'Nombre'), 'NOT_FOUND');
    await expectProfileError(service.deleteProfile('nope'), 'NOT_FOUND');
  });

  it('al borrar un perfil elimina sus carpetas y títulos', async () => {
    const profile = await service.createProfile({ name: 'Nikolas' });
    const media = createSqliteMediaRepository(database);
    const folder = await media.createFolder(profile.id, { name: 'Animes' });
    await media.addMedia(profile.id, { ...makeMediaDraft(), folderId: folder.id });

    await service.deleteProfile(profile.id);

    await expect(service.listProfiles()).resolves.toEqual([]);
    await expect(service.getActiveProfile()).resolves.toBeNull();
    await expect(media.listFolders(profile.id)).resolves.toEqual([]);
    await expect(media.listMedia(profile.id)).resolves.toEqual([]);
  });

  it('al borrar el perfil activo pasa al primero que quede', async () => {
    const first = await service.createProfile({ name: 'Nikolas' });
    const second = await service.createProfile({ name: 'Ana' });

    await service.deleteProfile(second.id);

    await expect(service.getActiveProfile()).resolves.toMatchObject({ id: first.id });
  });

  it('persiste perfiles y perfil activo entre instancias', async () => {
    const storage = createMemoryStorage();
    const firstDb = await openTestDatabase(storage);
    const first = createSqliteProfileService(firstDb);
    const profile = await first.createProfile({ name: 'Nikolas' });
    firstDb.close();

    const secondDb = await openTestDatabase(storage);
    const reloaded = createSqliteProfileService(secondDb);

    await expect(reloaded.listProfiles()).resolves.toEqual([profile]);
    await expect(reloaded.getActiveProfile()).resolves.toEqual(profile);
    secondDb.close();
  });
});
