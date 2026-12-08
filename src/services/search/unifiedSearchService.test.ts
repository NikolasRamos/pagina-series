import { describe, expect, it, vi } from 'vitest';

import { errorResponse, jsonResponse } from '../../test/http';
import { createUnifiedSearchService } from './unifiedSearchService';

const TMDB_RESULT = {
  id: 209867,
  media_type: 'tv',
  name: 'Frieren',
  poster_path: '/frieren.jpg',
  first_air_date: '2023-09-29',
  overview: 'Una elfa maga.',
  genre_ids: [16],
  origin_country: ['JP'],
};

const TMDB_MOVIE_RESULT = {
  id: 155,
  media_type: 'movie',
  title: 'El caballero oscuro',
  poster_path: '/batman.jpg',
  release_date: '2008-07-16',
  overview: 'Batman contra el Joker.',
  genre_ids: [28, 80],
};

const ANILIST_RESULT = {
  id: 154587,
  title: { english: 'Frieren', romaji: 'Sousou no Frieren', native: null },
  coverImage: { extraLarge: null, large: 'https://img/frieren.jpg' },
  seasonYear: 2023,
  startDate: { year: 2023 },
  description: 'Una maga elfa.',
  episodes: 28,
};

const ANILIST_DETAILS = { ...ANILIST_RESULT };
const TMDB_DETAILS = {
  ...TMDB_RESULT,
  genres: [{ id: 16 }],
  seasons: [{ season_number: 1, name: 'Temporada 1', episode_count: 28 }],
};

const TMDB_MOVIE_DETAILS = {
  ...TMDB_MOVIE_RESULT,
  genres: [{ id: 28 }],
};

function createService(fetchImpl: typeof fetch, tmdbApiKey = 'test-key') {
  return createUnifiedSearchService({ fetchImpl, tmdbApiKey });
}

describe('unifiedSearchService · search', () => {
  it('expone qué fuentes están disponibles', () => {
    const fetchMock = vi.fn<typeof fetch>();
    const withKey = createService(fetchMock);
    const withoutKey = createService(fetchMock, '');

    expect(withKey.sources).toEqual({ tmdb: true, anilist: true });
    expect(withoutKey.sources).toEqual({ tmdb: false, anilist: true });
  });

  it('busca en ambas fuentes y las combina', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ results: [TMDB_RESULT] }))
      .mockResolvedValueOnce(jsonResponse({ data: { Page: { media: [ANILIST_RESULT] } } }));
    const service = createService(fetchMock);

    const results = await service.search({ query: 'frieren', source: 'all' });

    expect(results.map((result) => result.source)).toEqual(['tmdb', 'anilist']);
    expect(results[0]).toMatchObject({ type: 'anime', source: 'tmdb' });
    expect(results[1]).toMatchObject({ type: 'anime', source: 'anilist' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('incluye películas de TMDB en la búsqueda combinada', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ results: [TMDB_RESULT, TMDB_MOVIE_RESULT] }))
      .mockResolvedValueOnce(jsonResponse({ data: { Page: { media: [] } } }));
    const service = createService(fetchMock);

    const results = await service.search({ query: 'batman', source: 'all' });

    expect(results.map((result) => result.type)).toEqual(['anime', 'movie']);
    expect(results[1]).toMatchObject({
      key: 'tmdb:movie:155',
      title: 'El caballero oscuro',
      year: 2008,
    });
  });

  it('filtra solo AniList cuando se pide esa fuente', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ data: { Page: { media: [ANILIST_RESULT] } } }));
    const service = createService(fetchMock);

    const results = await service.search({ query: 'frieren', source: 'anilist' });

    expect(results).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://graphql.anilist.co');
  });

  it('sin API key de TMDB sigue devolviendo resultados de AniList', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ data: { Page: { media: [ANILIST_RESULT] } } }));
    const service = createService(fetchMock, '');

    const results = await service.search({ query: 'frieren', source: 'all' });

    expect(results).toHaveLength(1);
    expect(results[0]?.source).toBe('anilist');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('devuelve vacío si se pide TMDB sin API key', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = createService(fetchMock, '');

    await expect(service.search({ query: 'frieren', source: 'tmdb' })).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignora búsquedas demasiado cortas sin llamar a las APIs', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = createService(fetchMock);

    await expect(service.search({ query: '  f ', source: 'all' })).resolves.toEqual([]);
    await expect(service.search({ query: '   ', source: 'all' })).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tolera que una fuente falle y devuelve la otra', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(errorResponse(500))
      .mockResolvedValueOnce(jsonResponse({ data: { Page: { media: [ANILIST_RESULT] } } }));
    const service = createService(fetchMock);

    const results = await service.search({ query: 'frieren', source: 'all' });

    expect(results).toHaveLength(1);
    expect(results[0]?.source).toBe('anilist');
  });

  it('propaga el error si todas las fuentes fallan', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(errorResponse(500))
      .mockResolvedValueOnce(errorResponse(500));
    const service = createService(fetchMock);

    await expect(service.search({ query: 'frieren', source: 'all' })).rejects.toMatchObject({
      code: 'TMDB_ERROR',
    });
  });

  it('reenvía el AbortSignal a ambas fuentes', async () => {
    const controller = new AbortController();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ results: [] }))
      .mockResolvedValueOnce(jsonResponse({ data: { Page: { media: [] } } }));
    const service = createService(fetchMock);

    await service.search({ query: 'frieren', source: 'all', signal: controller.signal });

    expect(fetchMock.mock.calls[0]![1]?.signal).toBe(controller.signal);
    expect(fetchMock.mock.calls[1]![1]?.signal).toBe(controller.signal);
  });
});

describe('unifiedSearchService · getDetails', () => {
  it('rutea a TMDB según la fuente del resultado', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(TMDB_DETAILS));
    const service = createService(fetchMock);

    const draft = await service.getDetails({ source: 'tmdb', sourceId: '209867', type: 'anime' });

    expect(String(fetchMock.mock.calls[0]![0])).toContain('/tv/209867');
    expect(draft.seasons).toHaveLength(1);
    expect(draft.type).toBe('anime');
  });

  it('rutea a TMDB /movie para películas', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(TMDB_MOVIE_DETAILS));
    const service = createService(fetchMock);

    const draft = await service.getDetails({ source: 'tmdb', sourceId: '155', type: 'movie' });

    expect(String(fetchMock.mock.calls[0]![0])).toContain('/movie/155');
    expect(draft.seasons).toEqual([
      { number: 1, name: 'Película', episodeCount: 1, isSpecial: false },
    ]);
    expect(draft.type).toBe('movie');
  });

  it('rutea a AniList según la fuente del resultado', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ data: { Media: ANILIST_DETAILS } }));
    const service = createService(fetchMock);

    const draft = await service.getDetails({ source: 'anilist', sourceId: '154587', type: 'anime' });

    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://graphql.anilist.co');
    expect(draft).toMatchObject({ source: 'anilist', type: 'anime' });
  });

  it('exige API key para obtener detalles de TMDB', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const service = createService(fetchMock, '');

    await expect(
      service.getDetails({ source: 'tmdb', sourceId: '209867', type: 'serie' }),
    ).rejects.toMatchObject({ code: 'MISSING_API_KEY' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
