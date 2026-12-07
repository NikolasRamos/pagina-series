import type { MediaDraft, SearchResult, Season } from '../../types';
import { fetchJson } from './http';
import { SearchServiceError } from './types';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const EPISODES_PER_PAGE = 10;

const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { extraLarge large }
  seasonYear
  startDate { year }
  description
  episodes
`;

const SEARCH_QUERY = `
  query SearchAnime($search: String!, $page: Int!, $perPage: Int!) {
    Page(page: $page, perPage: $perPage) {
      media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
        ${MEDIA_FIELDS}
      }
    }
  }
`;

const DETAILS_QUERY = `
  query AnimeDetails($id: Int!) {
    Media(id: $id, type: ANIME) {
      ${MEDIA_FIELDS}
    }
  }
`;

export interface AniListClientOptions {
  fetchImpl: typeof fetch;
  signal?: AbortSignal;
}

interface AniListTitle {
  english?: string | null;
  romaji?: string | null;
  native?: string | null;
}

interface AniListMedia {
  id?: number;
  title?: AniListTitle;
  coverImage?: { extraLarge?: string | null; large?: string | null };
  seasonYear?: number | null;
  startDate?: { year?: number | null } | null;
  description?: string | null;
  episodes?: number | null;
}

interface AniListPageResponse {
  Page?: { media?: AniListMedia[] };
}

interface AniListDetailsResponse {
  Media?: AniListMedia | null;
}

interface GraphQlResponse<T> {
  data?: T;
  errors?: Array<{ message?: string }>;
}

export function stripHtml(value: string | null | undefined): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function preferredTitle(title: AniListTitle | undefined): string {
  const candidates = [title?.english, title?.romaji, title?.native];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }

  return 'Sin título';
}

function toYear(media: AniListMedia): number | null {
  return media.seasonYear ?? media.startDate?.year ?? null;
}

function toSeason(media: AniListMedia): Season {
  const episodes = media.episodes;

  return {
    number: 1,
    name: 'Temporada 1',
    episodeCount: typeof episodes === 'number' && episodes > 0 ? episodes : 1,
    isSpecial: false,
  };
}

function toBase(media: AniListMedia): Omit<MediaDraft, 'seasons'> {
  const id = media.id ?? 0;

  return {
    source: 'anilist',
    sourceId: String(id),
    type: 'anime',
    title: preferredTitle(media.title),
    posterUrl: media.coverImage?.extraLarge ?? media.coverImage?.large ?? null,
    year: toYear(media),
    synopsis: stripHtml(media.description),
  };
}

async function requestGraphQl<T>(
  query: string,
  variables: Record<string, unknown>,
  options: AniListClientOptions,
): Promise<T> {
  const payload = await fetchJson<GraphQlResponse<T>>(
    options.fetchImpl,
    ANILIST_ENDPOINT,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: options.signal,
    },
    'AniList',
    'ANILIST_ERROR',
  );

  if (payload.errors !== undefined && payload.errors.length > 0) {
    throw new SearchServiceError(
      'ANILIST_ERROR',
      payload.errors[0]?.message ?? 'AniList devolvió un error.',
    );
  }

  if (payload.data === undefined) {
    throw new SearchServiceError('ANILIST_ERROR', 'AniList devolvió una respuesta vacía.');
  }

  return payload.data;
}

export async function searchAniList(
  query: string,
  options: AniListClientOptions,
): Promise<SearchResult[]> {
  const data = await requestGraphQl<AniListPageResponse>(
    SEARCH_QUERY,
    { search: query, page: 1, perPage: EPISODES_PER_PAGE },
    options,
  );

  return (data.Page?.media ?? []).map((media) => ({ ...toBase(media), key: `anilist:${media.id ?? 0}` }));
}

export async function getAniListDetails(
  sourceId: string,
  options: AniListClientOptions,
): Promise<MediaDraft> {
  const id = Number.parseInt(sourceId, 10);

  if (!Number.isInteger(id) || id <= 0) {
    throw new SearchServiceError('ANILIST_ERROR', 'El identificador de AniList no es válido.');
  }

  const data = await requestGraphQl<AniListDetailsResponse>(DETAILS_QUERY, { id }, options);

  if (!data.Media) {
    throw new SearchServiceError('ANILIST_ERROR', 'No encontramos ese anime en AniList.');
  }

  return {
    ...toBase(data.Media),
    seasons: [toSeason(data.Media)],
  };
}
