import { describe, expect, it } from 'vitest';

import { makeMediaDraft, makeSeason } from '../../test/factories';
import { createTestServices } from '../../test/services';
import { BACKUP_VERSION, type BackupFile } from './types';

function deterministicNow(): () => string {
  let tick = 0;
  return () => `2026-01-01T00:00:${String(tick++).padStart(2, '0')}.000Z`;
}

async function seed() {
  const created = await createTestServices({ now: deterministicNow() });
  const profile = await created.services.profiles.createProfile({ name: 'Nikolas' });
  const folder = await created.services.media.createFolder(profile.id, { name: 'Animes' });
  const item = await created.services.media.addMedia(profile.id, {
    ...makeMediaDraft({
      title: 'Frieren',
      type: 'anime',
      sourceId: '154587',
      seasons: [makeSeason(1, 3)],
    }),
    folderId: folder.id,
  });
  await created.services.media.toggleEpisode(profile.id, item.id, 1, 2);

  return { ...created, profile, folder, item };
}

function parseBackup(raw: string): BackupFile {
  return JSON.parse(raw) as BackupFile;
}

describe('backupService', () => {
  it('exporta todos los perfiles, carpetas, títulos y el perfil activo', async () => {
    const { services, profile, folder, item } = await seed();

    const backup = parseBackup(await services.backup.exportBackup());

    expect(backup.app).toBe('serielog');
    expect(backup.version).toBe(BACKUP_VERSION);
    expect(backup.activeProfileId).toBe(profile.id);
    expect(backup.profiles).toHaveLength(1);
    expect(backup.folders).toEqual([folder]);
    expect(backup.media).toHaveLength(1);
    expect(backup.media[0]).toMatchObject({
      id: item.id,
      title: 'Frieren',
      folderId: folder.id,
      progress: [{ seasonNumber: 1, watchedEpisodes: [2] }],
    });
  });

  it('importa un backup en otra base y reemplaza los datos existentes', async () => {
    const source = await seed();
    const raw = await source.services.backup.exportBackup();
    const target = await createTestServices({ now: deterministicNow() });
    const other = await target.services.profiles.createProfile({ name: 'Otro' });
    await target.services.media.addMedia(other.id, makeMediaDraft({ title: 'Viejo' }));

    const summary = await target.services.backup.importBackup(raw);

    expect(summary).toEqual({ profiles: 1, folders: 1, media: 1 });
    const sourceProfiles = await source.services.profiles.listProfiles();
    await expect(target.services.profiles.listProfiles()).resolves.toEqual(sourceProfiles);
    const targetProfiles = await target.services.profiles.listProfiles();
    const imported = targetProfiles[0];
    expect(imported).toBeDefined();

    if (imported === undefined) {
      throw new Error('El backup no importó el perfil.');
    }

    await expect(target.services.media.listMedia(imported.id)).resolves.toMatchObject([
      { title: 'Frieren', progress: [{ seasonNumber: 1, watchedEpisodes: [2] }] },
    ]);
    await expect(target.services.profiles.getActiveProfile()).resolves.toMatchObject({
      id: source.profile.id,
    });
  });

  it('hace round-trip del backup entre archivos SQLite distintos', async () => {
    const source = await seed();
    const raw = await source.services.backup.exportBackup();
    const target = await createTestServices();
    await target.services.backup.importBackup(raw);

    const reexported = await target.services.backup.exportBackup();

    expect(parseBackup(reexported).media).toEqual(parseBackup(raw).media);
    expect(parseBackup(reexported).folders).toEqual(parseBackup(raw).folders);
  });

  it('importa títulos con sinopsis vacía', async () => {
    const { services } = await seed();
    const backup = parseBackup(await services.backup.exportBackup());
    const first = backup.media[0];

    if (first === undefined) {
      throw new Error('El backup no exportó títulos.');
    }

    backup.media[0] = { ...first, synopsis: '' };

    await expect(services.backup.importBackup(JSON.stringify(backup))).resolves.toMatchObject({
      media: 1,
    });

    const profiles = await services.profiles.listProfiles();
    const imported = profiles[0];

    if (imported === undefined) {
      throw new Error('El backup no importó el perfil.');
    }

    await expect(services.media.listMedia(imported.id)).resolves.toMatchObject([
      { title: 'Frieren', synopsis: '' },
    ]);
  });

  it('conserva favoritos y posiciones en el round-trip', async () => {
    const source = await seed();
    await source.services.media.setFavorite(source.profile.id, source.item.id, true);
    const raw = await source.services.backup.exportBackup();
    const target = await createTestServices();
    await target.services.backup.importBackup(raw);

    const profiles = await target.services.profiles.listProfiles();
    const imported = profiles[0];

    if (imported === undefined) {
      throw new Error('El backup no importó el perfil.');
    }

    await expect(target.services.media.listMedia(imported.id)).resolves.toMatchObject([
      { title: 'Frieren', isFavorite: true, position: 0 },
    ]);
  });

  it('rechaza un JSON inválido', async () => {
    const { services } = await seed();

    await expect(services.backup.importBackup('no es json')).rejects.toMatchObject({
      code: 'INVALID_BACKUP',
    });
  });

  it('rechaza backups de otra app o versión', async () => {
    const { services } = await seed();
    const backup = parseBackup(await services.backup.exportBackup());

    await expect(
      services.backup.importBackup(JSON.stringify({ ...backup, app: 'otra' })),
    ).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
    await expect(
      services.backup.importBackup(JSON.stringify({ ...backup, version: 99 })),
    ).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  });

  it('rechaza carpetas duplicadas, referencias rotas y títulos repetidos', async () => {
    const { services, folder, item } = await seed();
    const backup = parseBackup(await services.backup.exportBackup());

    await expect(
      services.backup.importBackup(
        JSON.stringify({ ...backup, folders: [folder, { ...folder, id: 'folder-otra' }] }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_BACKUP' });

    await expect(
      services.backup.importBackup(
        JSON.stringify({ ...backup, media: [{ ...item, folderId: 'folder-fantasma' }] }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_BACKUP' });

    await expect(
      services.backup.importBackup(
        JSON.stringify({ ...backup, media: [item, { ...item, id: 'media-otra' }] }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  });

  it('no toca la base existente si el backup es inválido', async () => {
    const { services, item } = await seed();

    await expect(services.backup.importBackup('{')).rejects.toMatchObject({
      code: 'INVALID_BACKUP',
    });

    await expect(services.media.listMedia(item.userId)).resolves.toMatchObject([{ id: item.id }]);
  });
});
