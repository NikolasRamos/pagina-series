import type { Folder, MediaItem, Profile } from '../../types';

export const BACKUP_APP = 'serielog';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  activeProfileId: string | null;
  profiles: Profile[];
  folders: Folder[];
  media: MediaItem[];
}

export interface BackupSummary {
  profiles: number;
  folders: number;
  media: number;
}

export type BackupErrorCode = 'INVALID_BACKUP';

export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
  }
}

export interface BackupService {
  /** Serializa todos los perfiles, carpetas y títulos a JSON. */
  exportBackup(): Promise<string>;
  /** Reemplaza toda la base con el backup validado. */
  importBackup(raw: string): Promise<BackupSummary>;
}
