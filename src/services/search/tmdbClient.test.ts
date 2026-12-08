import { describe, expect, it, vi } from 'vitest';

import { errorResponse, jsonResponse } from '../../test/http';
import { getTmdbDetails, searchTmdb } from './tmdbClient';

const TMDB_SEARCH_RESPONSE = {
  results: [
    {
      id: 209867,
      media_type: 'tv',
      name: 'Frieren: Más allá del final del viaje',
      poster_path: '/frieren.jpg',
      first_air_date: '2023-09-29',
      overview: 'Una elfa maga recorre el mundo.',
      genre_ids: [16, 18],
      origin_country: ['JP'],
    },
    {
      id: 70523,
      media_type: 'tv',
      name: 'Dark',
      poster_path: null,
      first_air_date: '2017-12-01',
      overview: 'Viajes en el tiempo.',
      genre_ids: [18, 9648],
      origin_country: ['DE'],
    },
    {
      id: 155,
      media_type: 'movie',
      title: 'El caballero oscuro',
      poster_path: '/batman.jpg',
      release_date: '2008-07-16',
      overview: 'Batman contra el Joker.',
      genre_ids: [28, 80],
    },
    {
      id: 999,
      media_type: 'person',
      name: 'Christian Bale',
    },
  ],
};

const TMDB_DETAILS_RESPONSE = {
  id: 209867,
  name: 'Frieren: Más allá del final del viaje',
  poster_path: '/frieren.jpg',
  first_air_date: '2023-09-29',
  overview: 'Una elfa maga recorre el mundo.',
  genres: [{ id: 16 }, { id: 18 }],
  origin_country: ['JP'],
  seasons: [
    { season_number: 1, name: 'Temporada 1', episode_count: 28 },
    { season_number: 0, name: 'Especiales', episode_count: 2 },
    { season_number: 2, name: 'Temporada 2', episode_count: 10 },
  ],
};

const TMDB_MOVIE_DETAILS_RESPONSE = {
  id: 155,
  title: 'El caballero oscuro',
  poster_path: '/batman.jpg',
  release_date: '2008-07-16',
  overview: 'Batman contra el Joker.',
  genres: [{ id: 28 }, { id: 80 }],
};

function clientOptions(fetchImpl: typeof fetch) {
  return { apiKey: 'test-key', fetchImpl, language: 'es-ES' };
}

describe('searchTmdb', () => {
  it('consulta /search/multi y normaliza series, animes y películas', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(TMDB_SEARCH_RESPONSE));

    const results = await searchTmdb('frieren', clientOptions(fetchMock));

    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({
      key: 'tmdb:tv:209867',
      source: 'tmdb',
      sourceId: '209867',
      type: 'anime',
      title: 'Frieren: Más allá del final del viaje',
      posterUrl: 'https://image.tmdb.org/t/p/w500/frieren.jpg',
      year: 2023,
      synopsis: 'Una elfa maga recorre el mundo.',
    });
    expect(results[1]).toMatchObject({ key: 'tmdb:tv:70523', type: 'serie', posterUrl: null, year: 2017 });
    expect(results[2]).toEqual({
      key: 'tmdb:movie:155',
      source: 'tmdb',
      sourceId: '155',
      type: 'movie',
      title: 'El caballero oscuro',
      posterUrl: 'https://image.tmdb.org/t/p/w500/batman.jpg',
      year: 2008,
      synopsis: 'Batman contra el Joker.',
    });
  });

  it('descarta personas y tipos desconocidos', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(TMDB_SEARCH_RESPONSE));

    const results = await searchTmdb('batman', clientOptions(fetchMock));

    expect(results.map((result) => result.sourceId)).not.toContain('999');
  });

  it('arma la URL con api key, idioma y búsqueda codificada', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ results: [] }));

    await searchTmdb('frieren y fern', clientOptions(fetchMock));

    const [url] = fetchMock.mock.calls[0]!;
    expect(url).toContain('https://api.themoviedb.org/3/search/multi');
    expect(url).toContain('api_key=test-key');
    expect(url).toContain('language=es-ES');
    expect(decodeURIComponent(String(url).replaceAll('+', ' '))).toContain('query=frieren y fern');
    expect(url).toContain('include_adult=false');
  });

  it('propaga el AbortSignal', async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ results: [] }));

    await searchTmdb('frieren', { ...clientOptions(fetchMock), signal: controller.signal });

    const [, init] = fetchMock.mock.calls[0]!;
    expect(init?.signal).toBe(controller.signal);
  });

  it('lanza TMDB_ERROR cuando la API responde con error', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(errorResponse(401));

    await expect(searchTmdb('frieren', clientOptions(fetchMock))).rejects.toMatchObject({
      code: 'TMDB_ERROR',
      status: 401,
    });
  });

  it('lanza NETWORK cuando falla la conexión', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(searchTmdb('frieren', clientOptions(fetchMock))).rejects.toMatchObject({
      code: 'NETWORK',
    });
  });
});

describe('getTmdbDetails · series', () => {
  it('normaliza el detalle con temporadas y póster en alta calidad', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(TMDB_DETAILS_RESPONSE));

    const draft = await getTmdbDetails({ sourceId: '209867', type: 'serie' }, clientOptions(fetchMock));

    expect(draft).toMatchObject({
      source: 'tmdb',
      sourceId: '209867',
      type: 'anime',
      title: 'Frieren: Más allá del final del viaje',
      posterUrl: 'https://image.tmdb.org/t/p/w780/frieren.jpg',
      year: 2023,
    });
    expect(draft.seasons).toEqual([
      { number: 1, name: 'Temporada 1', episodeCount: 28, isSpecial: false },
      { number: 2, name: 'Temporada 2', episodeCount: 10, isSpecial: false },
    ]);
  });

  it('descarta la temporada 0 (especiales)', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(TMDB_DETAILS_RESPONSE));

    const draft = await getTmdbDetails({ sourceId: '209867', type: 'anime' }, clientOptions(fetchMock));

    expect(draft.seasons.some((season) => season.number === 0)).toBe(false);
    expect(draft.seasons.some((season) => season.isSpecial)).toBe(false);
  });

  it('usa una temporada de respaldo si no hay temporadas regulares', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        ...TMDB_DETAILS_RESPONSE,
        seasons: [{ season_number: 0, name: 'Especiales', episode_count: 4 }],
        number_of_episodes: 12,
      }),
    );

    const draft = await getTmdbDetails({ sourceId: '209867', type: 'serie' }, clientOptions(fetchMock));

    expect(draft.seasons).toEqual([
      { number: 1, name: 'Temporada 1', episodeCount: 12, isSpecial: false },
    ]);
  });

  it('consulta el endpoint de detalle del título', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(TMDB_DETAILS_RESPONSE));

    await getTmdbDetails({ sourceId: '209867', type: 'serie' }, clientOptions(fetchMock));

    const [url] = fetchMock.mock.calls[0]!;
    expect(url).toContain('https://api.themoviedb.org/3/tv/209867');
    expect(url).toContain('api_key=test-key');
  });
});

describe('getTmdbDetails · películas', () => {
  it('consulta /movie/{id} y modela la película como una temporada de un capítulo', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse(TMDB_MOVIE_DETAILS_RESPONSE));

    const draft = await getTmdbDetails({ sourceId: '155', type: 'movie' }, clientOptions(fetchMock));

    const [url] = fetchMock.mock.calls[0]!;
    expect(url).toContain('https://api.themoviedb.org/3/movie/155');
    expect(draft).toMatchObject({
      source: 'tmdb',
      sourceId: '155',
      type: 'movie',
      title: 'El caballero oscuro',
      posterUrl: 'https://image.tmdb.org/t/p/w780/batman.jpg',
      year: 2008,
      synopsis: 'Batman contra el Joker.',
    });
    expect(draft.seasons).toEqual([
      { number: 1, name: 'Película', episodeCount: 1, isSpecial: false },
    ]);
  });
});
