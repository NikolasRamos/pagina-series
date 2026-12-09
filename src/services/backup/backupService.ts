import type { Database } from 'sql.js';

import type { Folder, MediaItem, MediaSource, MediaType, Profile, Season, SeasonProgress } from '../../types';
import type { SqliteDatabase } from '../db';
import type { MediaRepository } from '../media';
import type { ProfileService } from '../profiles';
import {
  BACKUP_APP,
  BACKUP_VERSION,
  BackupError,
  type BackupFile,
  type BackupService,
  type BackupSummary,
} from './types';

interface BackupServiceOptions {
  database: SqliteDatabase;
  profiles: ProfileService;
  media: MediaRepository;
  now?: () => string;
}

const MEDIA_SOURCES: readonly MediaSource[] = ['tmdb', 'anilist'];
const MEDIA_TYPES: readonly MediaType[] = ['anime', 'serie', 'movie'];

function invalid(message: string): BackupError {
  return new BackupError('INVALID_BACKUP', message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, context: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw invalid(`${context} debe ser un objeto.`);
  }

  return value;
}

function requireArray(value: unknown, context: string): unknown[] {
  if (!Array.isArray(value)) {
    throw invalid(`${context} debe ser un array.`);
  }

  return value;
}

function requireString(record: Record<string, unknown>, key: string, context: string): string {
  const value = record[key];

  if (typeof value !== 'string' || value.length === 0) {
    throw invalid(`${context}.${key} debe ser un texto no vacío.`);
  }

  return value;
}

/** Acepta texto vacío; la sinopsis puede faltar legítimamente en la fuente. */
function requireText(record: Record<string, unknown>, key: string, context: string): string {
  const value = record[key];

  if (typeof value !== 'string') {
    throw invalid(`${context}.${key} debe ser un texto.`);
  }

  return value;
}

function optionalBoolean(
  record: Record<string, unknown>,
  key: string,
  fallback: boolean,
  context: string,
): boolean {
  const value = record[key];

  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== 'boolean') {
    throw invalid(`${context}.${key} debe ser booleano.`);
  }

  return value;
}

function optionalPosition(
  record: Record<string, unknown>,
  key: string,
  fallback: number,
  context: string,
): number {
  const value = record[key];

  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw invalid(`${context}.${key} debe ser un entero no negativo.`);
  }

  return value;
}

function requireNullableString(
  record: Record<string, unknown>,
  key: string,
  context: string,
): string | null {
  const value = record[key];

  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw invalid(`${context}.${key} debe ser texto o null.`);
  }

  return value;
}

function requireNullableNumber(
  record: Record<string, unknown>,
  key: string,
  context: string,
): number | null {
  const value = record[key];

  if (value === null) {
    return null;
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw invalid(`${context}.${key} debe ser un número o null.`);
  }

  return value;
}

function requireBoolean(record: Record<string, unknown>, key: string, context: string): boolean {
  const value = record[key];

  if (typeof value !== 'boolean') {
    throw invalid(`${context}.${key} debe ser booleano.`);
  }

  return value;
}

function parseSeason(value: unknown, context: string): Season {
  const record = requireRecord(value, context);
  const number = requireNullableNumber(record, 'number', context);
  const episodeCount = requireNullableNumber(record, 'episodeCount', context);

  if (number === null || !Number.isInteger(number) || number < 0) {
    throw invalid(`${context}.number debe ser un entero no negativo.`);
  }

  if (episodeCount === null || !Number.isInteger(episodeCount) || episodeCount < 0) {
    throw invalid(`${context}.episodeCount debe ser un entero no negativo.`);
  }

  return {
    number,
    name: requireString(record, 'name', context),
    episodeCount,
    isSpecial: requireBoolean(record, 'isSpecial', context),
  };
}

function parseProgress(value: unknown, context: string): SeasonProgress {
  const record = requireRecord(value, context);
  const seasonNumber = requireNullableNumber(record, 'seasonNumber', context);

  if (seasonNumber === null || !Number.isInteger(seasonNumber)) {
    throw invalid(`${context}.seasonNumber debe ser un entero.`);
  }

  const episodes = requireArray(record['watchedEpisodes'], `${context}.watchedEpisodes`);

  if (!episodes.every((episode) => typeof episode === 'number' && Number.isInteger(episode))) {
    throw invalid(`${context}.watchedEpisodes debe contener enteros.`);
  }

  return {
    seasonNumber,
    watchedEpisodes: episodes as number[],
  };
}

function parseProfile(value: unknown, index: number): Profile {
  const record = requireRecord(value, `profiles[${index}]`);
  return {
    id: requireString(record, 'id', `profiles[${index}]`),
    name: requireString(record, 'name', `profiles[${index}]`),
    createdAt: requireString(record, 'createdAt', `profiles[${index}]`),
    updatedAt: requireString(record, 'updatedAt', `profiles[${index}]`),
  };
}

function parseFolder(value: unknown, index: number): Folder {
  const context = `folders[${index}]`;
  const record = requireRecord(value, context);
  return {
    id: requireString(record, 'id', context),
    userId: requireString(record, 'userId', context),
    name: requireString(record, 'name', context),
    createdAt: requireString(record, 'createdAt', context),
  };
}

function parseMediaItem(value: unknown, index: number): MediaItem {
  const context = `media[${index}]`;
  const record = requireRecord(value, context);
  const source = requireString(record, 'source', context);
  const type = requireString(record, 'type', context);

  if (!MEDIA_SOURCES.includes(source as MediaSource)) {
    throw invalid(`${context}.source no es válido.`);
  }

  if (!MEDIA_TYPES.includes(type as MediaType)) {
    throw invalid(`${context}.type no es válido.`);
  }

  const seasons = requireArray(record['seasons'], `${context}.seasons`).map((season, seasonIndex) =>
    parseSeason(season, `${context}.seasons[${seasonIndex}]`),
  );
  const progress = requireArray(record['progress'], `${context}.progress`).map((entry, entryIndex) =>
    parseProgress(entry, `${context}.progress[${entryIndex}]`),
  );

  return {
    id: requireString(record, 'id', context),
    userId: requireString(record, 'userId', context),
    source: source as MediaSource,
    sourceId: requireString(record, 'sourceId', context),
    type: type as MediaType,
    title: requireString(record, 'title', context),
    posterUrl: requireNullableString(record, 'posterUrl', context),
    year: requireNullableNumber(record, 'year', context),
    synopsis: requireText(record, 'synopsis', context),
    folderId: requireNullableString(record, 'folderId', context),
    isFavorite: optionalBoolean(record, 'isFavorite', false, context),
    position: optionalPosition(record, 'position', index, context),
    seasons,
    progress,
    addedAt: requireString(record, 'addedAt', context),
    updatedAt: requireString(record, 'updatedAt', context),
  };
}

function parseBackup(raw: string): BackupFile {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw invalid('El archivo no es un JSON válido.');
  }

  const record = requireRecord(parsed, 'backup');

  if (record['app'] !== BACKUP_APP) {
    throw invalid('El archivo no es un backup de SerieLog.');
  }

  if (record['version'] !== BACKUP_VERSION) {
    throw invalid(`La versión del backup no es compatible (se esperaba ${BACKUP_VERSION}).`);
  }

  const profiles = requireArray(record['profiles'], 'profiles').map(parseProfile);
  const folders = requireArray(record['folders'], 'folders').map(parseFolder);
  const media = requireArray(record['media'], 'media').map(parseMediaItem);
  const activeProfileId = requireNullableString(record, 'activeProfileId', 'backup');

  validateBackup({ profiles, folders, media, activeProfileId });

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt:
      typeof record['exportedAt'] === 'string' ? record['exportedAt'] : new Date().toISOString(),
    activeProfileId,
    profiles,
    folders,
    media,
  };
}

function validateBackup(input: {
  profiles: Profile[];
  folders: Folder[];
  media: MediaItem[];
  activeProfileId: string | null;
}): void {
  const profileIds = new Set<string>();

  for (const profile of input.profiles) {
    if (profileIds.has(profile.id)) {
      throw invalid(`Hay perfiles duplicados con id ${profile.id}.`);
    }

    profileIds.add(profile.id);
  }

  const folderIds = new Set<string>();
  const folderNamesByProfile = new Map<string, Set<string>>();

  for (const folder of input.folders) {
    if (!profileIds.has(folder.userId)) {
      throw invalid(`La carpeta ${folder.id} pertenece a un perfil inexistente.`);
    }

    if (folderIds.has(folder.id)) {
      throw invalid(`Hay carpetas duplicadas con id ${folder.id}.`);
    }

    folderIds.add(folder.id);
    const names = folderNamesByProfile.get(folder.userId) ?? new Set<string>();
    const normalized = folder.name.toLowerCase();

    if (names.has(normalized)) {
      throw invalid(`Hay carpetas repetidas en un mismo perfil: ${folder.name}.`);
    }

    names.add(normalized);
    folderNamesByProfile.set(folder.userId, names);
  }

  const mediaKeys = new Set<string>();

  for (const item of input.media) {
    if (!profileIds.has(item.userId)) {
      throw invalid(`El título ${item.id} pertenece a un perfil inexistente.`);
    }

    if (item.folderId !== null) {
      const folder = input.folders.find((candidate) => candidate.id === item.folderId);

      if (folder === undefined || folder.userId !== item.userId) {
        throw invalid(`El título ${item.id} apunta a una carpeta inválida.`);
      }
    }

    const key = [item.userId, item.source, item.sourceId, item.type].join('\u0000');

    if (mediaKeys.has(key)) {
      throw invalid(`Hay títulos duplicados en un mismo perfil: ${item.title}.`);
    }

    mediaKeys.add(key);
  }

  if (input.activeProfileId !== null && !profileIds.has(input.activeProfileId)) {
    throw invalid('El perfil activo del backup no existe.');
  }
}

function insertBackup(db: Database, backup: BackupFile): void {
  db.run('DELETE FROM media');
  db.run('DELETE FROM folders');
  db.run('DELETE FROM profiles');
  db.run('DELETE FROM app_state');

  for (const profile of backup.profiles) {
    db.run('INSERT INTO profiles (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', [
      profile.id,
      profile.name,
      profile.createdAt,
      profile.updatedAt,
    ]);
  }

  for (const folder of backup.folders) {
    db.run('INSERT INTO folders (id, profile_id, name, created_at) VALUES (?, ?, ?, ?)', [
      folder.id,
      folder.userId,
      folder.name,
      folder.createdAt,
    ]);
  }

  for (const item of backup.media) {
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
  }

  if (backup.activeProfileId !== null) {
    db.run('INSERT INTO app_state (key, value) VALUES (?, ?)', [
      'active_profile_id',
      backup.activeProfileId,
    ]);
  }
}

export function createBackupService(options: BackupServiceOptions): BackupService {
  const now = options.now ?? (() => new Date().toISOString());

  return {
    async exportBackup() {
      const profiles = await options.profiles.listProfiles();
      const folders: Folder[] = [];
      const media: MediaItem[] = [];

      for (const profile of profiles) {
        folders.push(...(await options.media.listFolders(profile.id)));
        media.push(...(await options.media.listMedia(profile.id)));
      }

      const active = await options.profiles.getActiveProfile();
      const backup: BackupFile = {
        app: BACKUP_APP,
        version: BACKUP_VERSION,
        exportedAt: now(),
        activeProfileId: active === null ? null : active.id,
        profiles,
        folders,
        media,
      };

      return JSON.stringify(backup, null, 2);
    },

    async importBackup(raw: string): Promise<BackupSummary> {
      const backup = parseBackup(raw);

      await options.database.write((db) => {
        insertBackup(db, backup);
      });

      return {
        profiles: backup.profiles.length,
        folders: backup.folders.length,
        media: backup.media.length,
      };
    },
  };
}
