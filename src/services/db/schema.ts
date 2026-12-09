/**
 * Esquema versionado de SQLite. Cada entrada se aplica una sola vez y sube
 * `PRAGMA user_version`. Los ids propios se guardan como TEXT.
 */
export const SCHEMA_MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS folders (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS folders_profile_name
    ON folders(profile_id, name COLLATE NOCASE);

  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
    source TEXT NOT NULL,
    source_id TEXT NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    poster_url TEXT,
    year INTEGER,
    synopsis TEXT NOT NULL,
    seasons_json TEXT NOT NULL,
    progress_json TEXT NOT NULL,
    added_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(profile_id, source, source_id, type)
  );

  CREATE INDEX IF NOT EXISTS media_profile_updated
    ON media(profile_id, updated_at DESC);

  CREATE TABLE IF NOT EXISTS app_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  `
  ALTER TABLE media ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE media ADD COLUMN position INTEGER NOT NULL DEFAULT 0;

  UPDATE media SET position = (
    SELECT COUNT(*)
      FROM media AS previous
     WHERE previous.profile_id = media.profile_id
       AND previous.rowid < media.rowid
  );

  CREATE INDEX IF NOT EXISTS media_profile_position
    ON media(profile_id, position);
  `,
];
