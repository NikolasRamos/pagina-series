import type { Database } from 'sql.js';

import { createId } from '../../lib/id';
import {
  setAllWatched as setAllWatchedProgress,
  setSeasonWatched as setSeasonWatchedProgress,
  toggleEpisode as toggleEpisodeProgress,
} from '../../lib/progress';
import type { Folder, MediaItem, Season, SeasonProgress } from '../../types';
import {
  allRows,
  firstRow,
  readBoolean,
  readNullableNumber,
  readNullableString,
  readNumber,
  readString,
  type Row,
  type SqliteDatabase,
} from '../db';
import {
  MediaRepositoryError,
  type AddMediaInput,
  type CreateFolderInput,
  type MediaRepository,
} from './types';

const MAX_FOLDER_NAME_LENGTH = 60;

interface SqliteMediaRepositoryOptions {
  /** Inyectable en tests para fechas deterministas. */
  now?: () => string;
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

function toFolder(row: Row): Folder {
  return {
    id: readString(row, 'id'),
    userId: readString(row, 'profile_id'),
    name: readString(row, 'name'),
    createdAt: readString(row, 'created_at'),
  };
}

function parseSeasons(value: string): Season[] {
  const parsed: unknown = JSON.parse(value);

  if (!Array.isArray(parsed)) {
    throw new MediaRepositoryError('INVALID_INPUT', 'Las temporadas guardadas no son válidas.');
  }

  return parsed as Season[];
}

function parseProgress(value: string): SeasonProgress[] {
  const parsed: unknown = JSON.parse(value);

  if (!Array.isArray(parsed)) {
    throw new MediaRepositoryError('INVALID_INPUT', 'El progreso guardado no es válido.');
  }

  return parsed as SeasonProgress[];
}

function toMediaItem(row: Row): MediaItem {
  return {
    id: readString(row, 'id'),
    userId: readString(row, 'profile_id'),
    source: readString(row, 'source') as MediaItem['source'],
    sourceId: readString(row, 'source_id'),
    type: readString(row, 'type') as MediaItem['type'],
    title: readString(row, 'title'),
    posterUrl: readNullableString(row, 'poster_url'),
    year: readNullableNumber(row, 'year'),
    synopsis: readString(row, 'synopsis'),
    folderId: readNullableString(row, 'folder_id'),
    isFavorite: readBoolean(row, 'is_favorite'),
    position: readNumber(row, 'position'),
    seasons: parseSeasons(readString(row, 'seasons_json')),
    progress: parseProgress(readString(row, 'progress_json')),
    addedAt: readString(row, 'added_at'),
    updatedAt: readString(row, 'updated_at'),
  };
}

function findFolder(db: Database, userId: string, folderId: string): Folder | null {
  const row = firstRow(db, 'SELECT * FROM folders WHERE id = ? AND profile_id = ?', [
    folderId,
    userId,
  ]);

  return row === null ? null : toFolder(row);
}

function assertFolderAvailable(db: Database, userId: string, folderId: string | null): void {
  if (folderId !== null && findFolder(db, userId, folderId) === null) {
    throw new MediaRepositoryError('INVALID_FOLDER', 'La carpeta no existe o no es tuya.');
  }
}

function findOwnedFolder(db: Database, userId: string, folderId: string): Folder {
  const folder = findFolder(db, userId, folderId);

  if (folder === null) {
    throw new MediaRepositoryError('NOT_FOUND', 'La carpeta no existe o no es tuya.');
  }

  return folder;
}

function readMedia(db: Database, userId: string, mediaId: string): MediaItem {
  const row = firstRow(db, 'SELECT * FROM media WHERE id = ? AND profile_id = ?', [
    mediaId,
    userId,
  ]);

  if (row === null) {
    throw new MediaRepositoryError('NOT_FOUND', 'El título no existe o no es tuyo.');
  }

  return toMediaItem(row);
}

function findSeason(item: MediaItem, seasonNumber: number): Season {
  const season = item.seasons.find((candidate) => candidate.number === seasonNumber);

  if (season === undefined) {
    throw new MediaRepositoryError('NOT_FOUND', 'La temporada no existe.');
  }

  return season;
}

function folderNameExists(
  db: Database,
  userId: string,
  name: string,
  excludeId: string | null = null,
): boolean {
  return allRows(db, 'SELECT id, name FROM folders WHERE profile_id = ?', [userId]).some((row) => {
    const id = readString(row, 'id');
    return id !== excludeId && readString(row, 'name').toLowerCase() === name.toLowerCase();
  });
}

function updateMedia(db: Database, item: MediaItem): void {
  db.run(
    `UPDATE media
       SET title = ?, poster_url = ?, year = ?, synopsis = ?, folder_id = ?,
           is_favorite = ?, position = ?, seasons_json = ?, progress_json = ?,
           updated_at = ?
     WHERE id = ? AND profile_id = ?`,
    [
      item.title,
      item.posterUrl,
      item.year,
      item.synopsis,
      item.folderId,
      item.isFavorite ? 1 : 0,
      item.position,
      JSON.stringify(item.seasons),
      JSON.stringify(item.progress),
      item.updatedAt,
      item.id,
      item.userId,
    ],
  );
}

export function createSqliteMediaRepository(
  database: SqliteDatabase,
  options: SqliteMediaRepositoryOptions = {},
): MediaRepository {
  const now = options.now ?? (() => new Date().toISOString());

  return {
    async listFolders(userId) {
      return allRows(database.raw, 'SELECT * FROM folders WHERE profile_id = ? ORDER BY rowid', [
        userId,
      ]).map(toFolder);
    },

    async createFolder(userId: string, input: CreateFolderInput) {
      const name = normalizeFolderName(input.name);
      assertValidFolderName(name);

      return database.write((db) => {
        if (folderNameExists(db, userId, name)) {
          throw new MediaRepositoryError('DUPLICATE', 'Ya tenés una carpeta con ese nombre.');
        }

        const folder: Folder = {
          id: createId('folder'),
          userId,
          name,
          createdAt: now(),
        };

        db.run('INSERT INTO folders (id, profile_id, name, created_at) VALUES (?, ?, ?, ?)', [
          folder.id,
          folder.userId,
          folder.name,
          folder.createdAt,
        ]);

        return folder;
      });
    },

    async renameFolder(userId, folderId, name) {
      const normalized = normalizeFolderName(name);
      assertValidFolderName(normalized);

      return database.write((db) => {
        const folder = findOwnedFolder(db, userId, folderId);

        if (folderNameExists(db, userId, normalized, folder.id)) {
          throw new MediaRepositoryError('DUPLICATE', 'Ya tenés una carpeta con ese nombre.');
        }

        db.run('UPDATE folders SET name = ? WHERE id = ? AND profile_id = ?', [
          normalized,
          folder.id,
          userId,
        ]);

        return { ...folder, name: normalized };
      });
    },

    async deleteFolder(userId, folderId) {
      await database.write((db) => {
        const folder = findOwnedFolder(db, userId, folderId);
        const timestamp = now();

        db.run(
          'UPDATE media SET folder_id = NULL, updated_at = ? WHERE folder_id = ? AND profile_id = ?',
          [timestamp, folder.id, userId],
        );
        db.run('DELETE FROM folders WHERE id = ? AND profile_id = ?', [folder.id, userId]);
      });
    },

    async listMedia(userId) {
      return allRows(
        database.raw,
        'SELECT * FROM media WHERE profile_id = ? ORDER BY position, rowid',
        [userId],
      ).map(toMediaItem);
    },

    async addMedia(userId: string, input: AddMediaInput) {
      const folderId = input.folderId ?? null;
      const title = input.title.trim();

      if (title.length === 0) {
        throw new MediaRepositoryError('INVALID_INPUT', 'El título no puede estar vacío.');
      }

      return database.write((db) => {
        assertFolderAvailable(db, userId, folderId);

        const duplicate = firstRow(
          db,
          `SELECT 1 AS found FROM media
            WHERE profile_id = ? AND source = ? AND source_id = ? AND type = ?`,
          [userId, input.source, input.sourceId, input.type],
        );

        if (duplicate !== null) {
          throw new MediaRepositoryError('DUPLICATE', 'Ese título ya está en tu lista.');
        }

        const timestamp = now();
        const positionRow = firstRow(
          db,
          'SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM media WHERE profile_id = ?',
          [userId],
        );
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
          isFavorite: false,
          position: positionRow === null ? 0 : readNumber(positionRow, 'next_position'),
          seasons: normalizeSeasons(input.seasons),
          progress: [],
          addedAt: timestamp,
          updatedAt: timestamp,
        };

        db.run(
          `INSERT INTO media (
             id, profile_id, folder_id, source, source_id, type, title, poster_url, year,
             synopsis, is_favorite, position, seasons_json, progress_json, added_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            item.userId,
            item.folderId,
            item.source,
            item.sourceId,
            item.type,
            item.title,
            item.posterUrl,
            item.year,
            item.synopsis,
            item.isFavorite ? 1 : 0,
            item.position,
            JSON.stringify(item.seasons),
            JSON.stringify(item.progress),
            item.addedAt,
            item.updatedAt,
          ],
        );

        return item;
      });
    },

    async moveMedia(userId, mediaId, folderId) {
      return database.write((db) => {
        assertFolderAvailable(db, userId, folderId);
        const updated: MediaItem = {
          ...readMedia(db, userId, mediaId),
          folderId,
          updatedAt: now(),
        };

        updateMedia(db, updated);
        return updated;
      });
    },

    async setFavorite(userId, mediaId, favorite) {
      return database.write((db) => {
        const updated: MediaItem = {
          ...readMedia(db, userId, mediaId),
          isFavorite: favorite,
          updatedAt: now(),
        };

        updateMedia(db, updated);
        return updated;
      });
    },

    async reorderMedia(userId, mediaId, beforeMediaId) {
      return database.write((db) => {
        const items = allRows(
          db,
          'SELECT * FROM media WHERE profile_id = ? ORDER BY position, rowid',
          [userId],
        ).map(toMediaItem);
        const draggedIndex = items.findIndex((item) => item.id === mediaId);

        if (draggedIndex === -1) {
          throw new MediaRepositoryError('NOT_FOUND', 'El título no existe o no es tuyo.');
        }

        const [dragged] = items.splice(draggedIndex, 1);

        if (dragged === undefined) {
          throw new MediaRepositoryError('NOT_FOUND', 'El título no existe o no es tuyo.');
        }

        if (beforeMediaId === null) {
          items.push(dragged);
        } else {
          const targetIndex = items.findIndex((item) => item.id === beforeMediaId);

          if (targetIndex === -1) {
            throw new MediaRepositoryError(
              'NOT_FOUND',
              'El título de referencia no existe o no es tuyo.',
            );
          }

          items.splice(targetIndex, 0, dragged);
        }

        return items.map((item, index) => {
          if (item.position === index) {
            return item;
          }

          db.run('UPDATE media SET position = ? WHERE id = ? AND profile_id = ?', [
            index,
            item.id,
            userId,
          ]);

          return { ...item, position: index };
        });
      });
    },

    async removeMedia(userId, mediaId) {
      await database.write((db) => {
        const item = readMedia(db, userId, mediaId);
        db.run('DELETE FROM media WHERE id = ? AND profile_id = ?', [item.id, userId]);
      });
    },

    async toggleEpisode(userId, mediaId, seasonNumber, episodeNumber) {
      return database.write((db) => {
        const item = readMedia(db, userId, mediaId);
        const season = findSeason(item, seasonNumber);
        const updated: MediaItem = {
          ...item,
          progress: toggleEpisodeProgress(item.progress, season, episodeNumber),
          updatedAt: now(),
        };

        updateMedia(db, updated);
        return updated;
      });
    },

    async setSeasonWatched(userId, mediaId, seasonNumber, watched) {
      return database.write((db) => {
        const item = readMedia(db, userId, mediaId);
        const season = findSeason(item, seasonNumber);
        const updated: MediaItem = {
          ...item,
          progress: setSeasonWatchedProgress(item.progress, season, watched),
          updatedAt: now(),
        };

        updateMedia(db, updated);
        return updated;
      });
    },

    async setAllWatched(userId, mediaId, watched) {
      return database.write((db) => {
        const item = readMedia(db, userId, mediaId);
        const updated: MediaItem = {
          ...item,
          progress: setAllWatchedProgress(item.seasons, watched, item.progress),
          updatedAt: now(),
        };

        updateMedia(db, updated);
        return updated;
      });
    },
  };
}
