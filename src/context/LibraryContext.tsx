import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { AddMediaInput, MediaRepository } from '../services/media';
import type { Folder, MediaItem } from '../types';

export interface LibraryContextValue {
  folders: Folder[];
  media: MediaItem[];
  loading: boolean;
  loadError: string | null;
  reload: () => Promise<void>;
  createFolder: (name: string) => Promise<Folder>;
  renameFolder: (folderId: string, name: string) => Promise<Folder>;
  deleteFolder: (folderId: string) => Promise<void>;
  addMedia: (input: AddMediaInput) => Promise<MediaItem>;
  moveMedia: (mediaId: string, folderId: string | null) => Promise<MediaItem>;
  toggleFavorite: (mediaId: string) => Promise<MediaItem>;
  reorderMedia: (mediaId: string, beforeMediaId: string | null) => Promise<void>;
  removeMedia: (mediaId: string) => Promise<void>;
  toggleEpisode: (
    mediaId: string,
    seasonNumber: number,
    episodeNumber: number,
  ) => Promise<MediaItem>;
  setSeasonWatched: (
    mediaId: string,
    seasonNumber: number,
    watched: boolean,
  ) => Promise<MediaItem>;
  setAllWatched: (mediaId: string, watched: boolean) => Promise<MediaItem>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

interface LibraryProviderProps {
  userId: string;
  repository: MediaRepository;
  children: ReactNode;
}

export function LibraryProvider({ userId, repository, children }: LibraryProviderProps) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const [nextFolders, nextMedia] = await Promise.all([
        repository.listFolders(userId),
        repository.listMedia(userId),
      ]);

      setFolders(nextFolders);
      setMedia(nextMedia);
    } catch {
      setLoadError('No pudimos cargar tu biblioteca.');
    } finally {
      setLoading(false);
    }
  }, [repository, userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const replaceMedia = useCallback((updated: MediaItem) => {
    setMedia((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }, []);

  const createFolder = useCallback(
    async (name: string) => {
      const folder = await repository.createFolder(userId, { name });
      setFolders((current) => [...current, folder]);
      return folder;
    },
    [repository, userId],
  );

  const renameFolder = useCallback(
    async (folderId: string, name: string) => {
      const folder = await repository.renameFolder(userId, folderId, name);
      setFolders((current) => current.map((item) => (item.id === folder.id ? folder : item)));
      return folder;
    },
    [repository, userId],
  );

  const deleteFolder = useCallback(
    async (folderId: string) => {
      await repository.deleteFolder(userId, folderId);
      setFolders((current) => current.filter((folder) => folder.id !== folderId));
      setMedia((current) =>
        current.map((item) =>
          item.folderId === folderId ? { ...item, folderId: null } : item,
        ),
      );
    },
    [repository, userId],
  );

  const addMedia = useCallback(
    async (input: AddMediaInput) => {
      const item = await repository.addMedia(userId, input);
      setMedia((current) => [...current, item]);
      return item;
    },
    [repository, userId],
  );

  const moveMedia = useCallback(
    async (mediaId: string, folderId: string | null) => {
      const item = await repository.moveMedia(userId, mediaId, folderId);
      replaceMedia(item);
      return item;
    },
    [repository, userId, replaceMedia],
  );

  const toggleFavorite = useCallback(
    async (mediaId: string) => {
      const current = media.find((item) => item.id === mediaId);

      if (current === undefined) {
        throw new Error('El título no existe en la biblioteca.');
      }

      const item = await repository.setFavorite(userId, mediaId, !current.isFavorite);
      replaceMedia(item);
      return item;
    },
    [media, repository, userId, replaceMedia],
  );

  const reorderMedia = useCallback(
    async (mediaId: string, beforeMediaId: string | null) => {
      const updated = await repository.reorderMedia(userId, mediaId, beforeMediaId);

      setMedia((current) =>
        [...current]
          .map((item) => updated.find((candidate) => candidate.id === item.id) ?? item)
          .sort((a, b) => a.position - b.position),
      );
    },
    [repository, userId],
  );

  const removeMedia = useCallback(
    async (mediaId: string) => {
      await repository.removeMedia(userId, mediaId);
      setMedia((current) => current.filter((item) => item.id !== mediaId));
    },
    [repository, userId],
  );

  const toggleEpisode = useCallback(
    async (mediaId: string, seasonNumber: number, episodeNumber: number) => {
      const item = await repository.toggleEpisode(userId, mediaId, seasonNumber, episodeNumber);
      replaceMedia(item);
      return item;
    },
    [repository, userId, replaceMedia],
  );

  const setSeasonWatched = useCallback(
    async (mediaId: string, seasonNumber: number, watched: boolean) => {
      const item = await repository.setSeasonWatched(userId, mediaId, seasonNumber, watched);
      replaceMedia(item);
      return item;
    },
    [repository, userId, replaceMedia],
  );

  const setAllWatched = useCallback(
    async (mediaId: string, watched: boolean) => {
      const item = await repository.setAllWatched(userId, mediaId, watched);
      replaceMedia(item);
      return item;
    },
    [repository, userId, replaceMedia],
  );

  const value = useMemo<LibraryContextValue>(
    () => ({
      folders,
      media,
      loading,
      loadError,
      reload,
      createFolder,
      renameFolder,
      deleteFolder,
      addMedia,
      moveMedia,
      toggleFavorite,
      reorderMedia,
      removeMedia,
      toggleEpisode,
      setSeasonWatched,
      setAllWatched,
    }),
    [
      folders,
      media,
      loading,
      loadError,
      reload,
      createFolder,
      renameFolder,
      deleteFolder,
      addMedia,
      moveMedia,
      toggleFavorite,
      reorderMedia,
      removeMedia,
      toggleEpisode,
      setSeasonWatched,
      setAllWatched,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const context = useContext(LibraryContext);

  if (context === null) {
    throw new Error('useLibrary debe usarse dentro de <LibraryProvider>.');
  }

  return context;
}
