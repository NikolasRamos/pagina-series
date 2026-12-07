import { describe, expect, it } from 'vitest';

import {
  getMediaProgress,
  getMediaStatus,
  getSeasonProgress,
  isMediaComplete,
  isSeasonComplete,
  setAllWatched,
  setSeasonWatched,
  toggleEpisode,
} from '../lib/progress';
import { makeMediaItem, makeProgress, makeSeason } from '../test/factories';

describe('getSeasonProgress', () => {
  it('calcula el porcentaje de capítulos vistos', () => {
    const season = makeSeason(1, 10);
    const progress = makeProgress({ 1: [1, 2, 3, 4, 5] });

    expect(getSeasonProgress(progress, season)).toEqual({ watched: 5, total: 10, percentage: 50 });
  });

  it('ignora capítulos fuera de rango y duplicados', () => {
    const season = makeSeason(1, 8);
    const progress = makeProgress({ 1: [0, 2, 2, 8, 9, 20] });

    expect(getSeasonProgress(progress, season)).toEqual({ watched: 2, total: 8, percentage: 25 });
  });

  it('redondea el porcentaje al entero más cercano', () => {
    const season = makeSeason(1, 3);
    const progress = makeProgress({ 1: [1] });

    expect(getSeasonProgress(progress, season).percentage).toBe(33);
  });

  it('devuelve 0% cuando la temporada no tiene capítulos', () => {
    const season = makeSeason(1, 0);

    expect(getSeasonProgress([], season)).toEqual({ watched: 0, total: 0, percentage: 0 });
  });
});

describe('getMediaProgress', () => {
  it('suma el progreso de todas las temporadas', () => {
    const item = makeMediaItem({
      seasons: [makeSeason(1, 10), makeSeason(2, 8)],
      progress: makeProgress({ 1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 2: [1, 2, 3, 4] }),
    });

    expect(getMediaProgress(item)).toEqual({ watched: 14, total: 18, percentage: 78 });
  });

  it('no mezcla capítulos de temporadas distintas', () => {
    const item = makeMediaItem({
      seasons: [makeSeason(1, 5), makeSeason(2, 5)],
      progress: makeProgress({ 1: [1, 2, 3, 4, 5] }),
    });

    expect(getMediaProgress(item)).toEqual({ watched: 5, total: 10, percentage: 50 });
  });
});

describe('getMediaStatus', () => {
  it('está pendiente sin capítulos vistos', () => {
    const item = makeMediaItem({ seasons: [makeSeason(1, 10)] });

    expect(getMediaStatus(item)).toBe('pending');
  });

  it('está en curso con progreso parcial', () => {
    const item = makeMediaItem({
      seasons: [makeSeason(1, 10)],
      progress: makeProgress({ 1: [1, 2] }),
    });

    expect(getMediaStatus(item)).toBe('watching');
  });

  it('está completada al ver todos los capítulos', () => {
    const item = makeMediaItem({
      seasons: [makeSeason(1, 2)],
      progress: makeProgress({ 1: [1, 2] }),
    });

    expect(getMediaStatus(item)).toBe('completed');
  });

  it('está pendiente si todas las temporadas tienen 0 capítulos', () => {
    const item = makeMediaItem({ seasons: [makeSeason(1, 0)] });

    expect(getMediaStatus(item)).toBe('pending');
  });
});

describe('isSeasonComplete / isMediaComplete', () => {
  it('detecta una temporada completa', () => {
    const season = makeSeason(1, 3);

    expect(isSeasonComplete(makeProgress({ 1: [1, 2, 3] }), season)).toBe(true);
    expect(isSeasonComplete(makeProgress({ 1: [1, 2] }), season)).toBe(false);
  });

  it('detecta una serie completa', () => {
    const complete = makeMediaItem({
      seasons: [makeSeason(1, 2), makeSeason(2, 1)],
      progress: makeProgress({ 1: [1, 2], 2: [1] }),
    });
    const incomplete = makeMediaItem({
      seasons: [makeSeason(1, 2)],
      progress: makeProgress({ 1: [1] }),
    });

    expect(isMediaComplete(complete)).toBe(true);
    expect(isMediaComplete(incomplete)).toBe(false);
  });
});

describe('toggleEpisode', () => {
  it('agrega un capítulo sin mutar el progreso original', () => {
    const original = makeProgress({ 1: [1] });

    const next = toggleEpisode(original, makeSeason(1, 5), 2);

    expect(next).toEqual([{ seasonNumber: 1, watchedEpisodes: [1, 2] }]);
    expect(original).toEqual([{ seasonNumber: 1, watchedEpisodes: [1] }]);
  });

  it('quita un capítulo ya visto', () => {
    const next = toggleEpisode(makeProgress({ 1: [1, 2] }), makeSeason(1, 5), 2);

    expect(next).toEqual([{ seasonNumber: 1, watchedEpisodes: [1] }]);
  });

  it('elimina la entrada de la temporada cuando queda vacía', () => {
    const next = toggleEpisode(makeProgress({ 1: [1] }), makeSeason(1, 5), 1);

    expect(next).toEqual([]);
  });

  it('ignora capítulos fuera de rango', () => {
    const next = toggleEpisode(makeProgress({ 1: [1] }), makeSeason(1, 5), 9);

    expect(next).toEqual([{ seasonNumber: 1, watchedEpisodes: [1] }]);
  });

  it('mantiene los capítulos ordenados', () => {
    const next = toggleEpisode(makeProgress({ 1: [3] }), makeSeason(1, 5), 1);

    expect(next).toEqual([{ seasonNumber: 1, watchedEpisodes: [1, 3] }]);
  });
});

describe('setSeasonWatched', () => {
  it('marca todos los capítulos de la temporada', () => {
    const next = setSeasonWatched([], makeSeason(2, 4), true);

    expect(next).toEqual([{ seasonNumber: 2, watchedEpisodes: [1, 2, 3, 4] }]);
  });

  it('desmarca toda la temporada', () => {
    const next = setSeasonWatched(makeProgress({ 2: [1, 2, 3, 4] }), makeSeason(2, 4), false);

    expect(next).toEqual([]);
  });

  it('no toca otras temporadas', () => {
    const next = setSeasonWatched(makeProgress({ 1: [1], 2: [1, 2] }), makeSeason(2, 4), true);

    expect(next).toEqual([
      { seasonNumber: 1, watchedEpisodes: [1] },
      { seasonNumber: 2, watchedEpisodes: [1, 2, 3, 4] },
    ]);
  });
});

describe('setAllWatched', () => {
  it('marca todas las temporadas', () => {
    const seasons = [makeSeason(1, 2), makeSeason(2, 3)];

    expect(setAllWatched(seasons, true)).toEqual([
      { seasonNumber: 1, watchedEpisodes: [1, 2] },
      { seasonNumber: 2, watchedEpisodes: [1, 2, 3] },
    ]);
  });

  it('desmarca todas las temporadas', () => {
    const seasons = [makeSeason(1, 2), makeSeason(2, 3)];
    const progress = makeProgress({ 1: [1, 2], 2: [1, 2, 3] });

    expect(setAllWatched(seasons, false, progress)).toEqual([]);
  });
});
