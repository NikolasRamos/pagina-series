import { createId } from '../../lib/id';
import {
  setAllWatched as setAllWatchedProgress,
  setSeasonWatched as setSeasonWatchedProgress,
  toggleEpisode as toggleEpisodeProgress,
} from '../../lib/progress';
import { readJson, storageKey, writeJson } from '../../lib/storage';
import type { Folder, MediaItem, Season } from '../../types';
import {
  MediaRepositoryError,
  type AddMediaInput,
  type CreateFolderInput,
  type MediaRepository,
} from './types';

const MAX_FOLDER_NAME_LENGTH = 60;

interface MediaRepositoryOptions {
  /** Inyectable en tests para fechas deterministas. */
  now?: () => string;
}

function foldersKey(userId: string): string {
  return storageKey('users', userId, 'folders');
}

function mediaKey(userId: string): string {
  return storageKey('users', userId, 'media');
}

function normalizeFolderName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

function assertValidFolderName(name: string): void {
  if (name.length === 0) {
    throw new MediaRepositoryError('INVALID_INPUT', 'El nombre de la carpeta es obligatorio.');
  }

  if (name.length > MAX_FOLDER_NAME_LENGTH) {
    throw new MediaRepositoryError(
      'INVALID_INPUT',
      `El nombre de la carpeta no puede superar los ${MAX_FOLDER_NAME_LENGTH} caracteres.`,
    );
  }
}

function normalizeSeasons(seasons: Season[]): Season[] {
  return [...seasons]
    .map((season) => ({
      ...season,
      name: season.name.trim().length > 0 ? season.name : `Temporada ${season.number}`,
      episodeCount: Number.isFinite(season.episodeCount)
        ? Math.max(0, Math.floor(season.episodeCount))
        : 0,
    }))
    .sort((a, b) => a.number - b.number);
}

export function createLocalMediaRepository(
  options: MediaRepositoryOptions = {},
): MediaRepository {
  const now = options.now ?? (() => new Date().toISOString());

  function readFolders(userId: string): Folder[] {
    return readJson<Folder[]>(foldersKey(userId), []).filter(
      (folder) => folder.userId === userId,
    );
  }

  function writeFolders(userId: string, folders: Folder[]): void {
    writeJson(foldersKey(userId), folders);
  }

  function readMedia(userId: string): MediaItem[] {
    return readJson<MediaItem[]>(mediaKey(userId), []).filter((item) => item.userId === userId);
  }

  function writeMedia(userId: string, media: MediaItem[]): void {
    writeJson(mediaKey(userId), media);
  }

  function findFolder(userId: string, folderId: string): Folder {
    const folder = readFolders(userId).find((candidate) => candidate.id === folderId);

    if (!folder) {
      throw new MediaRepositoryError('INVALID_FOLDER', 'La carpeta no existe o no es tuya.');
    }

    return folder;
  }

  function findOwnedFolder(userId: string, folderId: string): Folder {
    const folder = readFolders(userId).find((candidate) => candidate.id === folderId);

    if (!folder) {
      throw new MediaRepositoryError('NOT_FOUND', 'La carpeta no existe o no es tuya.');
    }

    return folder;
  }

  function findMedia(userId: string, mediaId: string): MediaItem {
    const item = readMedia(userId).find((candidate) => candidate.id === mediaId);

    if (!item) {
      throw new MediaRepositoryError('NOT_FOUND', 'El título no existe o no es tuyo.');
    }

    return item;
  }

  function findSeason(item: MediaItem, seasonNumber: number): Season {
    const season = item.seasons.find((candidate) => candidate.number === seasonNumber);

    if (!season) {
      throw new MediaRepositoryError('NOT_FOUND', 'La temporada no existe.');
    }

    return season;
  }

  function assertFolderAvailable(userId: string, folderId: string | null): void {
    if (folderId !== null) {
      findFolder(userId, folderId);
    }
  }

  function saveMedia(userId: string, items: MediaItem[], updated: MediaItem): MediaItem {
    writeMedia(
      userId,
      items.map((item) => (item.id === updated.id ? updated : item)),
    );
    return updated;
  }

  return {
    async listFolders(userId) {
      return readFolders(userId);
    },

    async createFolder(userId: string, input: CreateFolderInput) {
      const name = normalizeFolderName(input.name);
      assertValidFolderName(name);

      const folders = readFolders(userId);

      if (folders.some((folder) => folder.name.toLowerCase() === name.toLowerCase())) {
        throw new MediaRepositoryError('DUPLICATE', 'Ya tenés una carpeta con ese nombre.');
      }

      const folder: Folder = {
        id: createId('folder'),
        userId,
        name,
        createdAt: now(),
      };

      writeFolders(userId, [...folders, folder]);

      return folder;
    },

    async renameFolder(userId, folderId, name) {
      const folder = findOwnedFolder(userId, folderId);
      const normalized = normalizeFolderName(name);
      assertValidFolderName(normalized);

      const duplicated = readFolders(userId).some(
        (candidate) =>
          candidate.id !== folder.id && candidate.name.toLowerCase() === normalized.toLowerCase(),
      );

      if (duplicated) {
        throw new MediaRepositoryError('DUPLICATE', 'Ya tenés una carpeta con ese nombre.');
      }

      const renamed: Folder = { ...folder, name: normalized };

      writeFolders(
        userId,
        readFolders(userId).map((candidate) => (candidate.id === folder.id ? renamed : candidate)),
      );

      return renamed;
    },

    async deleteFolder(userId, folderId) {
      const folder = findOwnedFolder(userId, folderId);
      const timestamp = now();

      writeFolders(
        userId,
        readFolders(userId).filter((candidate) => candidate.id !== folder.id),
      );

      writeMedia(
        userId,
        readMedia(userId).map((item) =>
          item.folderId === folder.id ? { ...item, folderId: null, updatedAt: timestamp } : item,
        ),
      );
    },

    async listMedia(userId) {
      return readMedia(userId);
    },

    async addMedia(userId: string, input: AddMediaInput) {
      const folderId = input.folderId ?? null;
      assertFolderAvailable(userId, folderId);

      const title = input.title.trim();

      if (title.length === 0) {
        throw new MediaRepositoryError('INVALID_INPUT', 'El título no puede estar vacío.');
      }

      const items = readMedia(userId);

      if (
        items.some(
          (item) =>
            item.source === input.source &&
            item.sourceId === input.sourceId &&
            item.type === input.type,
        )
      ) {
        throw new MediaRepositoryError('DUPLICATE', 'Ese título ya está en tu lista.');
      }

      const timestamp = now();
      const item: MediaItem = {
        id: createId('media'),
        userId,
        source: input.source,
        sourceId: input.sourceId,
        type: input.type,
        title,
        posterUrl: input.posterUrl,
        year: input.year,
        synopsis: input.synopsis.trim(),
        folderId,
        seasons: normalizeSeasons(input.seasons),
        progress: [],
        addedAt: timestamp,
        updatedAt: timestamp,
      };

      writeMedia(userId, [...items, item]);

      return item;
    },

    async moveMedia(userId, mediaId, folderId) {
      assertFolderAvailable(userId, folderId);
      const item = findMedia(userId, mediaId);

      return saveMedia(userId, readMedia(userId), {
        ...item,
        folderId,
        updatedAt: now(),
      });
    },

    async removeMedia(userId, mediaId) {
      const item = findMedia(userId, mediaId);

      writeMedia(
        userId,
        readMedia(userId).filter((candidate) => candidate.id !== item.id),
      );
    },

    async toggleEpisode(userId, mediaId, seasonNumber, episodeNumber) {
      const item = findMedia(userId, mediaId);
      const season = findSeason(item, seasonNumber);

      return saveMedia(userId, readMedia(userId), {
        ...item,
        progress: toggleEpisodeProgress(item.progress, season, episodeNumber),
        updatedAt: now(),
      });
    },

    async setSeasonWatched(userId, mediaId, seasonNumber, watched) {
      const item = findMedia(userId, mediaId);
      const season = findSeason(item, seasonNumber);

      return saveMedia(userId, readMedia(userId), {
        ...item,
        progress: setSeasonWatchedProgress(item.progress, season, watched),
        updatedAt: now(),
      });
    },

    async setAllWatched(userId, mediaId, watched) {
      const item = findMedia(userId, mediaId);

      return saveMedia(userId, readMedia(userId), {
        ...item,
        progress: setAllWatchedProgress(item.seasons, watched, item.progress),
        updatedAt: now(),
      });
    },
  };
}
