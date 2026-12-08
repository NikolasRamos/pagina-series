import type { Database } from 'sql.js';

import { createId } from '../../lib/id';
import { normalizeProfileName, validateProfileName } from '../../lib/validation';
import type { Profile } from '../../types';
import {
  allRows,
  firstRow,
  readString,
  type Row,
  type SqliteDatabase,
} from '../db';
import { ProfileError, type CreateProfileInput, type ProfileService } from './types';

const ACTIVE_PROFILE_KEY = 'active_profile_id';

interface SqliteProfileServiceOptions {
  now?: () => string;
}

function toProfile(row: Row): Profile {
  return {
    id: readString(row, 'id'),
    name: readString(row, 'name'),
    createdAt: readString(row, 'created_at'),
    updatedAt: readString(row, 'updated_at'),
  };
}

function listProfiles(db: Database): Profile[] {
  return allRows(db, 'SELECT * FROM profiles ORDER BY rowid').map(toProfile);
}

function findProfile(db: Database, profileId: string): Profile | null {
  const row = firstRow(db, 'SELECT * FROM profiles WHERE id = ?', [profileId]);
  return row === null ? null : toProfile(row);
}

function findProfileByName(db: Database, name: string): Profile | null {
  const match = listProfiles(db).find(
    (profile) => profile.name.toLowerCase() === name.toLowerCase(),
  );

  return match ?? null;
}

function readActiveProfileId(db: Database): string | null {
  const row = firstRow(db, 'SELECT value FROM app_state WHERE key = ?', [ACTIVE_PROFILE_KEY]);
  return row === null ? null : readString(row, 'value');
}

function writeActiveProfileId(db: Database, profileId: string | null): void {
  if (profileId === null) {
    db.run('DELETE FROM app_state WHERE key = ?', [ACTIVE_PROFILE_KEY]);
    return;
  }

  db.run(
    `INSERT INTO app_state (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [ACTIVE_PROFILE_KEY, profileId],
  );
}

function getActiveProfile(db: Database): Profile | null {
  const activeId = readActiveProfileId(db);

  if (activeId === null) {
    return null;
  }

  return findProfile(db, activeId);
}

export function createSqliteProfileService(
  database: SqliteDatabase,
  options: SqliteProfileServiceOptions = {},
): ProfileService {
  const now = options.now ?? (() => new Date().toISOString());

  return {
    async listProfiles() {
      return listProfiles(database.raw);
    },

    async createProfile(input: CreateProfileInput) {
      const name = normalizeProfileName(input.name);
      const validationError = validateProfileName(name);

      if (validationError !== null) {
        throw new ProfileError('INVALID_INPUT', validationError);
      }

      return database.write((db) => {
        if (findProfileByName(db, name) !== null) {
          throw new ProfileError('DUPLICATE', 'Ya existe un perfil con ese nombre.');
        }

        const timestamp = now();
        const profile: Profile = {
          id: createId('profile'),
          name,
          createdAt: timestamp,
          updatedAt: timestamp,
        };

        db.run(
          'INSERT INTO profiles (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)',
          [profile.id, profile.name, profile.createdAt, profile.updatedAt],
        );
        writeActiveProfileId(db, profile.id);

        return profile;
      });
    },

    async renameProfile(profileId, name) {
      const normalized = normalizeProfileName(name);
      const validationError = validateProfileName(normalized);

      if (validationError !== null) {
        throw new ProfileError('INVALID_INPUT', validationError);
      }

      return database.write((db) => {
        const profile = findProfile(db, profileId);

        if (profile === null) {
          throw new ProfileError('NOT_FOUND', 'El perfil no existe.');
        }

        const duplicate = findProfileByName(db, normalized);

        if (duplicate !== null && duplicate.id !== profile.id) {
          throw new ProfileError('DUPLICATE', 'Ya existe un perfil con ese nombre.');
        }

        const updated: Profile = { ...profile, name: normalized, updatedAt: now() };

        db.run('UPDATE profiles SET name = ?, updated_at = ? WHERE id = ?', [
          updated.name,
          updated.updatedAt,
          updated.id,
        ]);

        return updated;
      });
    },

    async deleteProfile(profileId) {
      await database.write((db) => {
        const profile = findProfile(db, profileId);

        if (profile === null) {
          throw new ProfileError('NOT_FOUND', 'El perfil no existe.');
        }

        db.run('DELETE FROM profiles WHERE id = ?', [profile.id]);

        if (readActiveProfileId(db) !== profile.id) {
          return;
        }

        const remaining = listProfiles(db);
        const next = remaining[0];

        writeActiveProfileId(db, next === undefined ? null : next.id);
      });
    },

    async getActiveProfile() {
      return getActiveProfile(database.raw);
    },

    async setActiveProfile(profileId) {
      return database.write((db) => {
        const profile = findProfile(db, profileId);

        if (profile === null) {
          throw new ProfileError('NOT_FOUND', 'El perfil no existe.');
        }

        writeActiveProfileId(db, profile.id);
        return profile;
      });
    },
  };
}
