import type { MediaDraft, MediaType, SearchResult } from '../../types';
import { fetchJson } from './http';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
const ANIMATION_GENRE_ID = 16;
const JAPAN_COUNTRY_CODE = 'JP';

export interface TmdbClientOptions {
  apiKey: string;
  fetchImpl: typeof fetch;
  language?: string;
  signal?: AbortSignal;
}

interface TmdbTvSummary {
  id?: number;
  name?: string;
  poster_path?: string | null;
  first_air_date?: string;
  overview?: string;
  genre_ids?: number[];
  origin_country?: string[];
}

interface TmdbSearchResponse {
  results?: TmdbTvSummary[];
}

interface TmdbSeasonSummary {
  season_number?: number;
  name?: string;
  episode_count?: number;
}

interface TmdbTvDetails extends TmdbTvSummary {
  genres?: Array<{ id?: number }>;
  seasons?: TmdbSeasonSummary[];
  number_of_episodes?: number;
}

function toYear(date: string | undefined): number | null {
  if (date === undefined || date.length < 4) {
    return null;
  }

  const year = Number.parseInt(date.slice(0, 4), 10);

  return Number.isFinite(year) ? year : null;
}

function toPosterUrl(path: string | null | undefined, size: 'w500' | 'w780'): string | null {
  return typeof path === 'string' && path.length > 0 ? `${TMDB_IMAGE_BASE}/${size}${path}` : null;
}

function detectType(genreIds: number[] | undefined, originCountry: string[] | undefined): MediaType {
  const isAnimation = genreIds?.includes(ANIMATION_GENRE_ID) ?? false;
  const isJapanese = originCountry?.includes(JAPAN_COUNTRY_CODE) ?? false;

  return isAnimation && isJapanese ? 'anime' : 'serie';
}

function buildUrl(path: string, apiKey: string, params: Record<string, string>): string {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('api_key', apiKey);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return url.toString();
}

export async function searchTmdb(query: string, options: TmdbClientOptions): Promise<SearchResult[]> {
  const url = buildUrl('/search/tv', options.apiKey, {
    query,
    language: options.language ?? 'es-ES',
    include_adult: 'false',
  });

  const data = await fetchJson<TmdbSearchResponse>(
    options.fetchImpl,
    url,
    { signal: options.signal },
    'TMDB',
    'TMDB_ERROR',
  );

  return (data.results ?? []).map((result) => {
    const id = result.id ?? 0;

    return {
      key: `tmdb:${id}`,
      source: 'tmdb',
      sourceId: String(id),
      type: detectType(result.genre_ids, result.origin_country),
      title: result.name ?? 'Sin título',
      posterUrl: toPosterUrl(result.poster_path, 'w500'),
      year: toYear(result.first_air_date),
      synopsis: result.overview ?? '',
    };
  });
}

export async function getTmdbDetails(
  sourceId: string,
  options: TmdbClientOptions,
): Promise<MediaDraft> {
  const url = buildUrl(`/tv/${encodeURIComponent(sourceId)}`, options.apiKey, {
    language: options.language ?? 'es-ES',
  });

  const data = await fetchJson<TmdbTvDetails>(
    options.fetchImpl,
    url,
    { signal: options.signal },
    'TMDB',
    'TMDB_ERROR',
  );

  const seasons = (data.seasons ?? [])
    .filter((season) => (season.season_number ?? 0) > 0 && (season.episode_count ?? 0) > 0)
    .map((season) => {
      const number = season.season_number ?? 0;

      return {
        number,
        name: season.name?.trim() ?? `Temporada ${number}`,
        episodeCount: season.episode_count ?? 0,
        isSpecial: false,
      };
    });

  const fallbackSeasons =
    seasons.length > 0
      ? seasons
      : [
          {
            number: 1,
            name: 'Temporada 1',
            episodeCount: Math.max(1, data.number_of_episodes ?? 1),
            isSpecial: false,
          },
        ];

  return {
    source: 'tmdb',
    sourceId,
    type: detectType(
      (data.genres ?? []).map((genre) => genre.id ?? 0),
      data.origin_country,
    ),
    title: data.name ?? 'Sin título',
    posterUrl: toPosterUrl(data.poster_path, 'w780'),
    year: toYear(data.first_air_date),
    synopsis: data.overview ?? '',
    seasons: fallbackSeasons,
  };
}
