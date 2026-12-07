import { describe, expect, it, vi } from 'vitest';

import { errorResponse, jsonResponse } from '../../test/http';
import { getAniListDetails, searchAniList } from './anilistClient';

const ANILIST_MEDIA = [
  {
    id: 154587,
    title: { english: 'Frieren: Beyond Journey’s End', romaji: 'Sousou no Frieren', native: null },
    coverImage: {
      extraLarge: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/frieren-xl.jpg',
      large: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/frieren.jpg',
    },
    seasonYear: 2023,
    startDate: { year: 2023 },
    description: '<p>Una <b>maga</b> elfa &amp; sus compañeros.</p>',
    episodes: 28,
  },
  {
    id: 269,
    title: { english: null, romaji: 'Bleach', native: null },
    coverImage: { extraLarge: null, large: 'https://img/bleach.jpg' },
    seasonYear: null,
    startDate: { year: 2004 },
    description: null,
    episodes: null,
  },
];

function anilistOptions(fetchImpl: typeof fetch) {
  return { fetchImpl };
}

describe('searchAniList', () => {
  it('consulta GraphQL y normaliza animes', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ data: { Page: { media: ANILIST_MEDIA } } }),
    );

    const results = await searchAniList('frieren', anilistOptions(fetchMock));

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      key: 'anilist:154587',
      source: 'anilist',
      sourceId: '154587',
      type: 'anime',
      title: 'Frieren: Beyond Journey’s End',
      posterUrl: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/frieren-xl.jpg',
      year: 2023,
      synopsis: 'Una maga elfa & sus compañeros.',
    });
    expect(results[1]).toMatchObject({
      title: 'Bleach',
      posterUrl: 'https://img/bleach.jpg',
      year: 2004,
      synopsis: '',
    });
  });

  it('envía el query GraphQL con type ANIME y variables', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ data: { Page: { media: [] } } }),
    );

    await searchAniList('frieren', anilistOptions(fetchMock));

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://graphql.anilist.co');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' });

    const body = JSON.parse(String(init?.body)) as {
      query: string;
      variables: { search: string; page: number; perPage: number };
    };

    expect(body.query).toContain('type: ANIME');
    expect(body.query).toContain('coverImage');
    expect(body.variables).toEqual({ search: 'frieren', page: 1, perPage: 10 });
  });

  it('lanza ANILIST_ERROR cuando la API responde con error', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(errorResponse(500));

    await expect(searchAniList('frieren', anilistOptions(fetchMock))).rejects.toMatchObject({
      code: 'ANILIST_ERROR',
      status: 500,
    });
  });

  it('lanza ANILIST_ERROR cuando GraphQL devuelve errors', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ errors: [{ message: 'Too many requests' }] }),
    );

    await expect(searchAniList('frieren', anilistOptions(fetchMock))).rejects.toMatchObject({
      code: 'ANILIST_ERROR',
    });
  });

  it('lanza NETWORK cuando falla la conexión', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(searchAniList('frieren', anilistOptions(fetchMock))).rejects.toMatchObject({
      code: 'NETWORK',
    });
  });
});

describe('getAniListDetails', () => {
  it('trae el detalle por id y arma una temporada consistente', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ data: { Media: ANILIST_MEDIA[0] } }),
    );

    const draft = await getAniListDetails('154587', anilistOptions(fetchMock));

    expect(draft).toMatchObject({
      source: 'anilist',
      sourceId: '154587',
      type: 'anime',
      title: 'Frieren: Beyond Journey’s End',
    });
    expect(draft.seasons).toEqual([
      { number: 1, name: 'Temporada 1', episodeCount: 28, isSpecial: false },
    ]);

    const body = JSON.parse(String(fetchMock.mock.calls[0]![1]?.body)) as {
      variables: { id: number };
    };
    expect(body.variables).toEqual({ id: 154587 });
  });

  it('usa 1 episodio cuando AniList no informa el total', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ data: { Media: ANILIST_MEDIA[1] } }),
    );

    const draft = await getAniListDetails('269', anilistOptions(fetchMock));

    expect(draft.seasons[0]).toMatchObject({ episodeCount: 1 });
  });

  it('lanza ANILIST_ERROR si el id no es numérico', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    await expect(getAniListDetails('abc', anilistOptions(fetchMock))).rejects.toMatchObject({
      code: 'ANILIST_ERROR',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
