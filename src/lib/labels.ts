import type { MediaSource, MediaStatus, MediaType } from '../types';

export const TYPE_LABELS: Record<MediaType, string> = {
  anime: 'Anime',
  serie: 'Serie',
  movie: 'Película',
};

export const STATUS_LABELS: Record<MediaStatus, string> = {
  pending: 'Pendiente',
  watching: 'Viendo',
  completed: 'Completada',
};

export const SOURCE_LABELS: Record<MediaSource, string> = {
  tmdb: 'TMDB',
  anilist: 'AniList',
};
