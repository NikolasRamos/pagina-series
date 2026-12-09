import { beforeEach, describe, expect, it } from 'vitest';

import { createMemoryStorage, type SqliteDatabase } from '../db';
import { createSqliteProfileService } from '../profiles';
import { makeMediaDraft, makeSeason } from '../../test/factories';
import { openTestDatabase } from '../../test/services';
import { createSqliteMediaRepository } from './sqliteMediaRepository';
import { MediaRepositoryError, type MediaRepository } from './types';
import type { AddMediaInput } from './types';

let USER_A = '';
let USER_B = '';

function mediaInput(overrides: Partial<AddMediaInput> = {}): AddMediaInput {
  return makeMediaDraft(overrides);
}

async function expectRepoError(
  promise: Promise<unknown>,
  code: MediaRepositoryError['code'],
): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

function deterministicNow(): () => string {
  let tick = 0;
  return () => `2026-01-01T00:00:${String(tick++).padStart(2, '0')}.000Z`;
}

describe('sqliteMediaRepository · carpetas', () => {
  let repo: MediaRepository;

  beforeEach(async () => {
    const database = await openTestDatabase();
    const profiles = createSqliteProfileService(database);
    USER_A = (await profiles.createProfile({ name: 'Perfil A' })).id;
    USER_B = (await profiles.createProfile({ name: 'Perfil B' })).id;
    repo = createSqliteMediaRepository(database, { now: deterministicNow() });
  });

  it('crea una carpeta con el nombre normalizado y asociada al perfil', async () => {
    const folder = await repo.createFolder(USER_A, { name: '  Animes 2026  ' });

    expect(folder.name).toBe('Animes 2026');
    expect(folder.userId).toBe(USER_A);
    expect(folder.id).toBeTruthy();
    await expect(repo.listFolders(USER_A)).resolves.toEqual([folder]);
  });

  it('rechaza nombres vacíos', async () => {
    await expectRepoError(repo.createFolder(USER_A, { name: '   ' }), 'INVALID_INPUT');
  });

  it('rechaza carpetas duplicadas sin distinguir mayúsculas', async () => {
    await repo.createFolder(USER_A, { name: 'Terminadas' });

    await expectRepoError(repo.createFolder(USER_A, { name: 'terminadas' }), 'DUPLICATE');
  });

  it('permite el mismo nombre de carpeta en perfiles distintos', async () => {
    await repo.createFolder(USER_A, { name: 'Terminadas' });

    await expect(repo.createFolder(USER_B, { name: 'Terminadas' })).resolves.toMatchObject({
      userId: USER_B,
    });
  });

  it('renombra una carpeta propia', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Series' });

    const renamed = await repo.renameFolder(USER_A, folder.id, '  Series 2026 ');

    expect(renamed.name).toBe('Series 2026');
    await expect(repo.listFolders(USER_A)).resolves.toEqual([renamed]);
  });

  it('rechaza renombrar a un nombre ya usado por otra carpeta propia', async () => {
    const first = await repo.createFolder(USER_A, { name: 'Animes' });
    await repo.createFolder(USER_A, { name: 'Series' });

    await expectRepoError(repo.renameFolder(USER_A, first.id, 'series'), 'DUPLICATE');
  });

  it('permite renombrar una carpeta a su mismo nombre', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Animes' });

    await expect(repo.renameFolder(USER_A, folder.id, 'Animes')).resolves.toMatchObject({
      name: 'Animes',
    });
  });

  it('no permite renombrar ni eliminar carpetas de otro perfil', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Privada' });

    await expectRepoError(repo.renameFolder(USER_B, folder.id, 'Hackeada'), 'NOT_FOUND');
    await expectRepoError(repo.deleteFolder(USER_B, folder.id), 'NOT_FOUND');
    await expect(repo.listFolders(USER_A)).resolves.toEqual([folder]);
  });

  it('al eliminar una carpeta deja sus títulos sin carpeta', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Animes' });
    const other = await repo.createFolder(USER_A, { name: 'Series' });
    await repo.addMedia(USER_A, mediaInput({ folderId: folder.id }));
    await repo.addMedia(USER_A, mediaInput({ folderId: other.id }));

    await repo.deleteFolder(USER_A, folder.id);

    const media = await repo.listMedia(USER_A);

    expect(media.filter((item) => item.folderId === null)).toHaveLength(1);
    expect(media.filter((item) => item.folderId === other.id)).toHaveLength(1);
    await expect(repo.listFolders(USER_A)).resolves.toHaveLength(1);
  });

  it('aísla las carpetas por perfil', async () => {
    await repo.createFolder(USER_A, { name: 'De A' });
    await repo.createFolder(USER_B, { name: 'De B' });

    await expect(repo.listFolders(USER_A)).resolves.toMatchObject([{ name: 'De A' }]);
    await expect(repo.listFolders(USER_B)).resolves.toMatchObject([{ name: 'De B' }]);
  });
});

describe('sqliteMediaRepository · títulos y progreso', () => {
  let repo: MediaRepository;

  beforeEach(async () => {
    const database = await openTestDatabase();
    const profiles = createSqliteProfileService(database);
    USER_A = (await profiles.createProfile({ name: 'Perfil A' })).id;
    USER_B = (await profiles.createProfile({ name: 'Perfil B' })).id;
    repo = createSqliteMediaRepository(database, { now: deterministicNow() });
  });

  it('agrega un título con progreso vacío y sin carpeta por defecto', async () => {
    const input = mediaInput({ title: 'Frieren', type: 'anime' });

    const item = await repo.addMedia(USER_A, input);

    expect(item).toMatchObject({
      userId: USER_A,
      title: 'Frieren',
      type: 'anime',
      folderId: null,
      progress: [],
    });
    expect(item.seasons).toEqual(input.seasons);
  });

  it('agrega un título directamente en una carpeta propia', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Animes' });

    const item = await repo.addMedia(USER_A, mediaInput({ folderId: folder.id }));

    expect(item.folderId).toBe(folder.id);
  });

  it('rechaza carpetas que no pertenecen al perfil', async () => {
    const foreignFolder = await repo.createFolder(USER_B, { name: 'Ajena' });

    await expectRepoError(
      repo.addMedia(USER_A, mediaInput({ folderId: foreignFolder.id })),
      'INVALID_FOLDER',
    );

    const own = await repo.addMedia(USER_A, mediaInput());
    await expectRepoError(repo.moveMedia(USER_A, own.id, foreignFolder.id), 'INVALID_FOLDER');
  });

  it('rechaza títulos duplicados de la misma fuente', async () => {
    await repo.addMedia(USER_A, mediaInput({ source: 'tmdb', sourceId: '42' }));

    await expectRepoError(
      repo.addMedia(USER_A, mediaInput({ source: 'tmdb', sourceId: '42' })),
      'DUPLICATE',
    );
  });

  it('permite el mismo id externo en fuentes distintas', async () => {
    await repo.addMedia(USER_A, mediaInput({ source: 'tmdb', sourceId: '42' }));

    await expect(
      repo.addMedia(USER_A, mediaInput({ source: 'anilist', sourceId: '42' })),
    ).resolves.toMatchObject({ source: 'anilist' });
  });

  it('permite el mismo id externo con distinto tipo', async () => {
    await repo.addMedia(USER_A, mediaInput({ source: 'tmdb', sourceId: '42', type: 'serie' }));

    await expect(
      repo.addMedia(USER_A, mediaInput({ source: 'tmdb', sourceId: '42', type: 'movie' })),
    ).resolves.toMatchObject({ type: 'movie' });
  });

  it('rechaza duplicados del mismo id, tipo y fuente aunque cambie el título', async () => {
    await repo.addMedia(
      USER_A,
      mediaInput({ source: 'tmdb', sourceId: '42', type: 'serie', title: 'Original' }),
    );

    await expectRepoError(
      repo.addMedia(
        USER_A,
        mediaInput({ source: 'tmdb', sourceId: '42', type: 'serie', title: 'Otro título' }),
      ),
      'DUPLICATE',
    );
  });

  it('permite al mismo título en perfiles distintos', async () => {
    await repo.addMedia(USER_A, mediaInput({ source: 'tmdb', sourceId: '7' }));

    await expect(
      repo.addMedia(USER_B, mediaInput({ source: 'tmdb', sourceId: '7' })),
    ).resolves.toMatchObject({ userId: USER_B });
  });

  it('aísla los títulos por perfil', async () => {
    const item = await repo.addMedia(USER_A, mediaInput({ title: 'Solo de A' }));

    await expect(repo.listMedia(USER_B)).resolves.toEqual([]);
    await expect(repo.listMedia(USER_A)).resolves.toMatchObject([{ id: item.id }]);
  });

  it('no permite leer, mover ni eliminar títulos ajenos', async () => {
    const item = await repo.addMedia(USER_A, mediaInput());
    const folder = await repo.createFolder(USER_B, { name: 'B' });

    await expectRepoError(repo.moveMedia(USER_B, item.id, folder.id), 'NOT_FOUND');
    await expectRepoError(repo.moveMedia(USER_B, item.id, null), 'NOT_FOUND');
    await expectRepoError(repo.removeMedia(USER_B, item.id), 'NOT_FOUND');
    await expectRepoError(repo.toggleEpisode(USER_B, item.id, 1, 1), 'NOT_FOUND');
    await expectRepoError(repo.setAllWatched(USER_B, item.id, true), 'NOT_FOUND');
    await expect(repo.listMedia(USER_A)).resolves.toHaveLength(1);
  });

  it('mueve un título entre carpetas y actualiza la fecha de actividad', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Terminadas' });
    const item = await repo.addMedia(USER_A, mediaInput());

    const moved = await repo.moveMedia(USER_A, item.id, folder.id);

    expect(moved.folderId).toBe(folder.id);
    expect(moved.updatedAt >= item.updatedAt).toBe(true);
    const unfiled = await repo.moveMedia(USER_A, item.id, null);
    expect(unfiled.folderId).toBeNull();
  });

  it('marca y desmarca favoritos sin cambiar de carpeta', async () => {
    const folder = await repo.createFolder(USER_A, { name: 'Animes' });
    const item = await repo.addMedia(USER_A, mediaInput({ folderId: folder.id }));

    const favorite = await repo.setFavorite(USER_A, item.id, true);
    expect(favorite).toMatchObject({ isFavorite: true, folderId: folder.id });

    const unfavorite = await repo.setFavorite(USER_A, item.id, false);
    expect(unfavorite).toMatchObject({ isFavorite: false, folderId: folder.id });
  });

  it('reordena manualmente y renumera las posiciones del perfil', async () => {
    const first = await repo.addMedia(USER_A, mediaInput({ title: 'Primero' }));
    const second = await repo.addMedia(USER_A, mediaInput({ title: 'Segundo' }));
    const third = await repo.addMedia(USER_A, mediaInput({ title: 'Tercero' }));

    const reordered = await repo.reorderMedia(USER_A, third.id, first.id);

    expect(reordered.map((item) => item.id)).toEqual([third.id, first.id, second.id]);
    expect(reordered.map((item) => item.position)).toEqual([0, 1, 2]);
    await expect(repo.listMedia(USER_A)).resolves.toMatchObject([
      { id: third.id, position: 0 },
      { id: first.id, position: 1 },
      { id: second.id, position: 2 },
    ]);
  });

  it('mueve un título al final de la lista', async () => {
    const first = await repo.addMedia(USER_A, mediaInput({ title: 'Primero' }));
    const second = await repo.addMedia(USER_A, mediaInput({ title: 'Segundo' }));

    const reordered = await repo.reorderMedia(USER_A, first.id, null);

    expect(reordered.map((item) => item.id)).toEqual([second.id, first.id]);
    expect(reordered.map((item) => item.position)).toEqual([0, 1]);
  });

  it('no permite cambiar favoritos ni reordenar títulos ajenos', async () => {
    const item = await repo.addMedia(USER_A, mediaInput());
    const other = await repo.addMedia(USER_B, mediaInput());

    await expectRepoError(repo.setFavorite(USER_B, item.id, true), 'NOT_FOUND');
    await expectRepoError(repo.reorderMedia(USER_B, item.id, null), 'NOT_FOUND');
    await expectRepoError(repo.reorderMedia(USER_A, item.id, other.id), 'NOT_FOUND');
  });

  it('elimina un título propio', async () => {
    const item = await repo.addMedia(USER_A, mediaInput());

    await repo.removeMedia(USER_A, item.id);

    await expect(repo.listMedia(USER_A)).resolves.toEqual([]);
  });

  it('alterna capítulos y actualiza la fecha de actividad', async () => {
    const item = await repo.addMedia(USER_A, mediaInput({ seasons: [makeSeason(1, 3)] }));

    const watched = await repo.toggleEpisode(USER_A, item.id, 1, 2);

    expect(watched.progress).toEqual([{ seasonNumber: 1, watchedEpisodes: [2] }]);
    expect(watched.updatedAt >= item.updatedAt).toBe(true);

    const unwatched = await repo.toggleEpisode(USER_A, item.id, 1, 2);
    expect(unwatched.progress).toEqual([]);
  });

  it('rechaza temporadas inexistentes', async () => {
    const item = await repo.addMedia(USER_A, mediaInput({ seasons: [makeSeason(1, 3)] }));

    await expectRepoError(repo.toggleEpisode(USER_A, item.id, 9, 1), 'NOT_FOUND');
    await expectRepoError(repo.setSeasonWatched(USER_A, item.id, 9, true), 'NOT_FOUND');
  });

  it('ignora capítulos fuera de rango sin romper el progreso', async () => {
    const item = await repo.addMedia(USER_A, mediaInput({ seasons: [makeSeason(1, 3)] }));

    const result = await repo.toggleEpisode(USER_A, item.id, 1, 10);

    expect(result.progress).toEqual([]);
  });

  it('marca y desmarca una temporada completa', async () => {
    const item = await repo.addMedia(
      USER_A,
      mediaInput({
        seasons: [makeSeason(1, 2), makeSeason(2, 2)],
      }),
    );
    await repo.toggleEpisode(USER_A, item.id, 2, 2);

    const marked = await repo.setSeasonWatched(USER_A, item.id, 1, true);
    expect(marked.progress).toEqual([
      { seasonNumber: 1, watchedEpisodes: [1, 2] },
      { seasonNumber: 2, watchedEpisodes: [2] },
    ]);

    const unmarked = await repo.setSeasonWatched(USER_A, item.id, 1, false);
    expect(unmarked.progress).toEqual([{ seasonNumber: 2, watchedEpisodes: [2] }]);
  });

  it('marca y desmarca la serie completa', async () => {
    const item = await repo.addMedia(
      USER_A,
      mediaInput({ seasons: [makeSeason(1, 2), makeSeason(2, 1)] }),
    );

    const complete = await repo.setAllWatched(USER_A, item.id, true);
    expect(complete.progress).toEqual([
      { seasonNumber: 1, watchedEpisodes: [1, 2] },
      { seasonNumber: 2, watchedEpisodes: [1] },
    ]);

    const cleared = await repo.setAllWatched(USER_A, item.id, false);
    expect(cleared.progress).toEqual([]);
  });

  it('persiste los datos en el archivo SQLite entre instancias', async () => {
    const storage = createMemoryStorage();
    const firstDb = await openTestDatabase(storage);
    const firstProfiles = createSqliteProfileService(firstDb);
    const firstUser = (await firstProfiles.createProfile({ name: 'Persistente' })).id;
    const firstRepo = createSqliteMediaRepository(firstDb, { now: deterministicNow() });
    const item = await firstRepo.addMedia(firstUser, mediaInput({ title: 'Persistente' }));
    await firstRepo.toggleEpisode(firstUser, item.id, 1, 1);
    firstDb.close();

    const secondDb: SqliteDatabase = await openTestDatabase(storage);
    const reloaded = createSqliteMediaRepository(secondDb);

    await expect(reloaded.listMedia(firstUser)).resolves.toMatchObject([
      { title: 'Persistente', progress: [{ seasonNumber: 1, watchedEpisodes: [1] }] },
    ]);
    secondDb.close();
  });

  it('no filtra datos de un perfil en la sesión de otro', async () => {
    const item = await repo.addMedia(USER_A, mediaInput({ title: 'Secreto de A' }));
    await repo.toggleEpisode(USER_A, item.id, 1, 1);

    await repo.addMedia(USER_B, mediaInput({ title: 'Propio de B' }));

    const userBMedia = await repo.listMedia(USER_B);
    expect(userBMedia.map((media) => media.title)).toEqual(['Propio de B']);
    await expect(repo.listMedia(USER_B)).resolves.not.toEqual(
      expect.arrayContaining([expect.objectContaining({ title: 'Secreto de A' })]),
    );
  });
});
