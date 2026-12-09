import type { Folder, MediaDraft, MediaItem } from '../../types';

export interface AddMediaInput extends MediaDraft {
  folderId?: string | null;
}

export interface CreateFolderInput {
  name: string;
}

export type MediaRepositoryErrorCode =
  | 'NOT_FOUND'
  | 'INVALID_FOLDER'
  | 'DUPLICATE'
  | 'INVALID_INPUT';

export class MediaRepositoryError extends Error {
  readonly code: MediaRepositoryErrorCode;

  constructor(code: MediaRepositoryErrorCode, message: string) {
    super(message);
    this.name = 'MediaRepositoryError';
    this.code = code;
  }
}

/**
 * Contrato de persistencia. `userId` es el id del perfil local. La
 * implementación actual usa SQLite; otra (Supabase, sync) puede reemplazarla
 * sin tocar la UI.
 */
export interface MediaRepository {
  listFolders(userId: string): Promise<Folder[]>;
  createFolder(userId: string, input: CreateFolderInput): Promise<Folder>;
  renameFolder(userId: string, folderId: string, name: string): Promise<Folder>;
  deleteFolder(userId: string, folderId: string): Promise<void>;

  listMedia(userId: string): Promise<MediaItem[]>;
  addMedia(userId: string, input: AddMediaInput): Promise<MediaItem>;
  moveMedia(userId: string, mediaId: string, folderId: string | null): Promise<MediaItem>;
  setFavorite(userId: string, mediaId: string, favorite: boolean): Promise<MediaItem>;
  /**
   * Mueve el título justo antes de `beforeMediaId` (o al final si es null) y
   * renumera las posiciones del perfil. Devuelve la lista completa actualizada.
   */
  reorderMedia(
    userId: string,
    mediaId: string,
    beforeMediaId: string | null,
  ): Promise<MediaItem[]>;
  removeMedia(userId: string, mediaId: string): Promise<void>;

  toggleEpisode(
    userId: string,
    mediaId: string,
    seasonNumber: number,
    episodeNumber: number,
  ): Promise<MediaItem>;
  setSeasonWatched(
    userId: string,
    mediaId: string,
    seasonNumber: number,
    watched: boolean,
  ): Promise<MediaItem>;
  setAllWatched(userId: string, mediaId: string, watched: boolean): Promise<MediaItem>;
}
