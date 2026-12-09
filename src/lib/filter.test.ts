import { describe, expect, it } from 'vitest';

import {
  countMediaForView,
  filterMedia,
  sortMedia,
  sortMediaByActivity,
} from '../lib/filter';
import type { LibraryFilters, LibraryView } from '../types';
import { makeMediaItem, makeProgress, makeSeason } from '../test/factories';

const DEFAULT_FILTERS: LibraryFilters = {
  type: 'all',
  status: 'all',
  query: '',
  sort: 'custom',
};

const ALL_VIEW: LibraryView = { kind: 'all' };
const FAVORITES_VIEW: LibraryView = { kind: 'favorites' };
const UNFILED_VIEW: LibraryView = { kind: 'unfiled' };
const FOLDER_VIEW: LibraryView = { kind: 'folder', folderId: 'folder-a' };

const pendingSerie = makeMediaItem({
  id: 'pending-serie',
  title: 'Dark',
  type: 'serie',
  folderId: null,
});
const watchingAnime = makeMediaItem({
  id: 'watching-anime',
  title: 'Frieren',
  type: 'anime',
  folderId: 'folder-a',
  seasons: [makeSeason(1, 4)],
  progress: makeProgress({ 1: [1] }),
});
const completedAnime = makeMediaItem({
  id: 'completed-anime',
  title: 'Jujutsu Kaisen',
  type: 'anime',
  folderId: 'folder-a',
  isFavorite: true,
  seasons: [makeSeason(1, 2)],
  progress: makeProgress({ 1: [1, 2] }),
});

const ITEMS = [pendingSerie, watchingAnime, completedAnime];

describe('filterMedia · vista', () => {
  it('"Todas" incluye todos los títulos', () => {
    expect(filterMedia(ITEMS, ALL_VIEW, DEFAULT_FILTERS)).toHaveLength(3);
  });

  it('"Sin carpeta" solo incluye títulos sin carpeta', () => {
    const result = filterMedia(ITEMS, UNFILED_VIEW, DEFAULT_FILTERS);

    expect(result.map((item) => item.id)).toEqual(['pending-serie']);
  });

  it('una carpeta solo incluye sus títulos', () => {
    const result = filterMedia(ITEMS, FOLDER_VIEW, DEFAULT_FILTERS);

    expect(result.map((item) => item.id)).toEqual(['watching-anime', 'completed-anime']);
  });

  it('"Favoritos" incluye solo los títulos marcados', () => {
    const result = filterMedia(ITEMS, FAVORITES_VIEW, DEFAULT_FILTERS);

    expect(result.map((item) => item.id)).toEqual(['completed-anime']);
  });
});

describe('filterMedia · filtros combinables', () => {
  it('filtra por tipo anime', () => {
    const result = filterMedia(ITEMS, ALL_VIEW, { ...DEFAULT_FILTERS, type: 'anime' });

    expect(result.map((item) => item.id)).toEqual(['watching-anime', 'completed-anime']);
  });

  it('filtra por estado completadas', () => {
    const result = filterMedia(ITEMS, ALL_VIEW, { ...DEFAULT_FILTERS, status: 'completed' });

    expect(result.map((item) => item.id)).toEqual(['completed-anime']);
  });

  it('filtra por estado pendientes', () => {
    const result = filterMedia(ITEMS, ALL_VIEW, { ...DEFAULT_FILTERS, status: 'pending' });

    expect(result.map((item) => item.id)).toEqual(['pending-serie']);
  });

  it('filtra por estado viendo', () => {
    const result = filterMedia(ITEMS, ALL_VIEW, { ...DEFAULT_FILTERS, status: 'watching' });

    expect(result.map((item) => item.id)).toEqual(['watching-anime']);
  });

  it('busca por título sin distinguir mayúsculas ni espacios extra', () => {
    const result = filterMedia(ITEMS, ALL_VIEW, { ...DEFAULT_FILTERS, query: '  jUjUtSu  ' });

    expect(result.map((item) => item.id)).toEqual(['completed-anime']);
  });

  it('combina vista, tipo, estado y búsqueda', () => {
    const result = filterMedia(ITEMS, FOLDER_VIEW, {
      type: 'anime',
      status: 'watching',
      query: 'frie',
      sort: 'custom',
    });

    expect(result.map((item) => item.id)).toEqual(['watching-anime']);
  });

  it('devuelve vacío cuando nada coincide', () => {
    expect(filterMedia(ITEMS, ALL_VIEW, { ...DEFAULT_FILTERS, query: 'no existe' })).toEqual([]);
  });
});

describe('countMediaForView', () => {
  it('cuenta todos los títulos', () => {
    expect(countMediaForView(ITEMS, ALL_VIEW)).toBe(3);
  });

  it('cuenta títulos sin carpeta', () => {
    expect(countMediaForView(ITEMS, UNFILED_VIEW)).toBe(1);
  });

  it('cuenta títulos de una carpeta', () => {
    expect(countMediaForView(ITEMS, FOLDER_VIEW)).toBe(2);
  });

  it('cuenta los favoritos', () => {
    expect(countMediaForView(ITEMS, FAVORITES_VIEW)).toBe(1);
  });
});

describe('sortMedia', () => {
  const older = makeMediaItem({
    id: 'older',
    title: 'Zeta',
    year: 2019,
    position: 2,
    addedAt: '2026-01-01T00:00:00.000Z',
  });
  const newer = makeMediaItem({
    id: 'newer',
    title: 'Alfa',
    year: 2024,
    position: 0,
    addedAt: '2026-03-01T00:00:00.000Z',
  });
  const middle = makeMediaItem({
    id: 'middle',
    title: 'Beta',
    year: null,
    position: 1,
    addedAt: '2026-02-01T00:00:00.000Z',
  });
  const SORTABLE = [older, newer, middle];

  it('ordena alfabéticamente por título', () => {
    expect(sortMedia(SORTABLE, 'title').map((item) => item.id)).toEqual([
      'newer',
      'middle',
      'older',
    ]);
  });

  it('ordena por año de estreno, con los títulos sin año al final', () => {
    expect(sortMedia(SORTABLE, 'release').map((item) => item.id)).toEqual([
      'newer',
      'older',
      'middle',
    ]);
  });

  it('ordena por fecha de agregado, más recientes primero', () => {
    expect(sortMedia(SORTABLE, 'added').map((item) => item.id)).toEqual([
      'newer',
      'middle',
      'older',
    ]);
  });

  it('respeta la posición manual en el orden personalizado', () => {
    expect(sortMedia(SORTABLE, 'custom').map((item) => item.id)).toEqual([
      'newer',
      'middle',
      'older',
    ]);
  });

  it('no muta el arreglo original', () => {
    const items = [...SORTABLE];

    sortMedia(items, 'title');

    expect(items).toEqual(SORTABLE);
  });
});

describe('sortMediaByActivity', () => {
  it('ordena por última actividad descendente', () => {
    const older = makeMediaItem({ id: 'older', updatedAt: '2026-01-01T00:00:00.000Z' });
    const newer = makeMediaItem({ id: 'newer', updatedAt: '2026-02-01T00:00:00.000Z' });

    expect(sortMediaByActivity([older, newer]).map((item) => item.id)).toEqual(['newer', 'older']);
  });

  it('no muta el arreglo original', () => {
    const items = [pendingSerie, watchingAnime];
    const snapshot = [...items];

    sortMediaByActivity(items);

    expect(items).toEqual(snapshot);
  });
});
