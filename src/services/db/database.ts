import initSqlJs, {
  type BindParams,
  type Database,
  type SqlValue,
} from 'sql.js';

import { SCHEMA_MIGRATIONS } from './schema';
import type { DatabaseStorage } from './types';

export type Row = Record<string, SqlValue>;

export interface OpenDatabaseOptions {
  storage: DatabaseStorage;
  /** Binario del WASM; en tests se lee de node_modules. */
  wasmBinary?: ArrayBuffer;
  /** Para el navegador: URL resuelta por Vite (`?url`). */
  locateFile?: (file: string) => string;
}

export function firstRow(db: Database, sql: string, params: BindParams = []): Row | null {
  const result = db.exec(sql, params);
  const first = result[0];

  if (first === undefined || first.values.length === 0) {
    return null;
  }

  const values = first.values[0];

  if (values === undefined) {
    return null;
  }

  const row: Row = {};

  first.columns.forEach((column, index) => {
    row[column] = values[index] ?? null;
  });

  return row;
}

export function allRows(db: Database, sql: string, params: BindParams = []): Row[] {
  const result = db.exec(sql, params);
  const first = result[0];

  if (first === undefined) {
    return [];
  }

  return first.values.map((values) => {
    const row: Row = {};

    first.columns.forEach((column, index) => {
      row[column] = values[index] ?? null;
    });

    return row;
  });
}

export function readNumber(row: Row, column: string): number {
  const value = row[column];

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Se esperaba un número en la columna ${column}.`);
  }

  return value;
}

export function readBoolean(row: Row, column: string): boolean {
  const value = row[column];

  if (value === 0) {
    return false;
  }

  if (value === 1) {
    return true;
  }

  throw new Error(`Se esperaba un booleano en la columna ${column}.`);
}

export function readString(row: Row, column: string): string {
  const value = row[column];

  if (typeof value !== 'string') {
    throw new Error(`Se esperaba texto en la columna ${column}.`);
  }

  return value;
}

export function readNullableString(row: Row, column: string): string | null {
  const value = row[column];

  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new Error(`Se esperaba texto o NULL en la columna ${column}.`);
  }

  return value;
}

export function readNullableNumber(row: Row, column: string): number | null {
  const value = row[column];

  if (value === null) {
    return null;
  }

  if (typeof value !== 'number') {
    throw new Error(`Se esperaba un número o NULL en la columna ${column}.`);
  }

  return value;
}

export function readStringArray(row: Row, column: string): string[] {
  const value = row[column];

  if (typeof value !== 'string') {
    throw new Error(`Se esperaba JSON en la columna ${column}.`);
  }

  const parsed: unknown = JSON.parse(value);

  if (!Array.isArray(parsed) || !parsed.every((entry) => typeof entry === 'string')) {
    throw new Error(`La columna ${column} no contiene un array de texto.`);
  }

  return parsed;
}

/**
 * Envuelve una base sql.js. Las lecturas son sincrónicas; cada escritura se
 * hace en una transacción y, al confirmar, se exporta el archivo a storage.
 */
export class SqliteDatabase {
  private constructor(
    private readonly db: Database,
    private readonly storage: DatabaseStorage,
  ) {}

  static async open(options: OpenDatabaseOptions): Promise<SqliteDatabase> {
    const SQL = await initSqlJs({
      ...(options.wasmBinary === undefined ? {} : { wasmBinary: options.wasmBinary }),
      ...(options.locateFile === undefined ? {} : { locateFile: options.locateFile }),
    });
    const stored = await options.storage.load();
    const db = stored === null ? new SQL.Database() : new SQL.Database(stored);
    const database = new SqliteDatabase(db, options.storage);
    const migrated = database.migrate();

    if (stored === null || migrated) {
      await database.persist();
    }

    return database;
  }

  /** Base cruda para helpers de consulta dentro de una transacción. */
  get raw(): Database {
    return this.db;
  }

  query(sql: string, params: BindParams = []): Row[] {
    return allRows(this.db, sql, params);
  }

  queryOne(sql: string, params: BindParams = []): Row | null {
    return firstRow(this.db, sql, params);
  }

  /** Ejecuta una escritura atómica y persiste el archivo una sola vez. */
  async write<T>(work: (db: Database) => T): Promise<T> {
    this.db.run('BEGIN IMMEDIATE');

    try {
      const result = work(this.db);
      this.db.run('COMMIT');
      await this.persist();
      return result;
    } catch (error) {
      try {
        this.db.run('ROLLBACK');
      } catch {
        // Si el ROLLBACK falla, conservamos el error original.
      }

      throw error;
    }
  }

  /** Exporta el archivo SQLite completo (para backup binario o debug). */
  export(): Uint8Array {
    return this.db.export();
  }

  close(): void {
    this.db.close();
  }

  private migrate(): boolean {
    const db = this.db;
    db.run('PRAGMA foreign_keys = ON');
    const versionRow = firstRow(db, 'PRAGMA user_version');
    const current = versionRow === null ? 0 : Number(versionRow['user_version'] ?? 0);

    if (current >= SCHEMA_MIGRATIONS.length) {
      return false;
    }

    db.run('BEGIN IMMEDIATE');

    try {
      for (let index = current; index < SCHEMA_MIGRATIONS.length; index += 1) {
        const migration = SCHEMA_MIGRATIONS[index];

        if (migration !== undefined) {
          db.run(migration);
        }
      }

      db.run(`PRAGMA user_version = ${SCHEMA_MIGRATIONS.length}`);
      db.run('COMMIT');
      return true;
    } catch (error) {
      db.run('ROLLBACK');
      throw error;
    }
  }

  private async persist(): Promise<void> {
    await this.storage.save(this.db.export());
  }
}
