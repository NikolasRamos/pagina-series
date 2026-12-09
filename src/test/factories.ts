import type { Folder, MediaDraft, MediaItem, Profile, SearchResult, Season } from '../types';

let sequence = 0;

const FIXED_DATE = '2026-01-01T00:00:00.000Z';

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  sequence += 1;
  return {
    id: `profile-${sequence}`,
    name: `Perfil ${sequence}`,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

export function makeFolder(overrides: Partial<Folder> = {}): Folder {
  sequence += 1;
  return {
    id: `folder-${sequence}`,
    userId: 'user-1',
    name: `Folder ${sequence}`,
    createdAt: FIXED_DATE,
    ...overrides,
  };
}

export function makeSeason(number: number, episodeCount = 10, overrides: Partial<Season> = {}): Season {
  return {
    number,
    name: `Temporada ${number}`,
    episodeCount,
    isSpecial: false,
    ...overrides,
  };
}

export function makeMediaItem(overrides: Partial<MediaItem> = {}): MediaItem {
  sequence += 1;
  const seasons = overrides.seasons ?? [makeSeason(1, 10)];
  return {
    id: `media-${sequence}`,
    userId: 'user-1',
    source: 'tmdb',
    sourceId: String(sequence),
    type: 'serie',
    title: `Show ${sequence}`,
    posterUrl: null,
    year: 2020,
    synopsis: '',
    folderId: null,
    isFavorite: false,
    position: sequence - 1,
    seasons,
    progress: [],
    addedAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

/** Construye progreso a partir de un mapa temporada -> capítulos vistos. */
export function makeProgress(episodesBySeason: Record<number, number[]>) {
  return Object.entries(episodesBySeason).map(([seasonNumber, watchedEpisodes]) => ({
    seasonNumber: Number(seasonNumber),
    watchedEpisodes,
  }));
}

export function makeMediaDraft(overrides: Partial<MediaDraft> = {}): MediaDraft {
  sequence += 1;
  return {
    source: 'tmdb',
    sourceId: String(sequence),
    type: 'serie',
    title: `Draft ${sequence}`,
    posterUrl: `https://image.tmdb.org/t/p/w500/poster-${sequence}.jpg`,
    year: 2024,
    synopsis: 'Una sinopsis de prueba.',
    seasons: [makeSeason(1, 10)],
    ...overrides,
  };
}

export function makeSearchResult(overrides: Partial<SearchResult> = {}): SearchResult {
  sequence += 1;
  return {
    key: `tmdb:${sequence}`,
    source: 'tmdb',
    sourceId: String(sequence),
    type: 'serie',
    title: `Result ${sequence}`,
    posterUrl: null,
    year: 2024,
    synopsis: 'Sinopsis de resultado.',
    ...overrides,
  };
}

export function resetFactories() {
  sequence = 0;
}
