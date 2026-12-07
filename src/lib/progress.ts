import type { MediaItem, MediaStatus, ProgressSummary, Season, SeasonProgress } from '../types';

function episodesForSeason(progress: SeasonProgress[], seasonNumber: number): number[] {
  return progress.find((entry) => entry.seasonNumber === seasonNumber)?.watchedEpisodes ?? [];
}

function validEpisodes(episodes: number[], episodeCount: number): number[] {
  return episodes.filter(
    (episode) => Number.isInteger(episode) && episode >= 1 && episode <= episodeCount,
  );
}

function sortProgress(progress: SeasonProgress[]): SeasonProgress[] {
  return [...progress].sort((a, b) => a.seasonNumber - b.seasonNumber);
}

export function getSeasonProgress(progress: SeasonProgress[], season: Season): ProgressSummary {
  const watched = new Set(validEpisodes(episodesForSeason(progress, season.number), season.episodeCount)).size;
  const total = Math.max(0, season.episodeCount);

  return {
    watched,
    total,
    percentage: total === 0 ? 0 : Math.round((watched / total) * 100),
  };
}

export function getMediaProgress(item: Pick<MediaItem, 'seasons' | 'progress'>): ProgressSummary {
  return item.seasons.reduce<ProgressSummary>(
    (accumulator, season) => {
      const summary = getSeasonProgress(item.progress, season);
      const watched = accumulator.watched + summary.watched;
      const total = accumulator.total + summary.total;

      return {
        watched,
        total,
        percentage: total === 0 ? 0 : Math.round((watched / total) * 100),
      };
    },
    { watched: 0, total: 0, percentage: 0 },
  );
}

export function isSeasonComplete(progress: SeasonProgress[], season: Season): boolean {
  if (season.episodeCount <= 0) {
    return false;
  }

  return getSeasonProgress(progress, season).watched >= season.episodeCount;
}

export function isMediaComplete(item: Pick<MediaItem, 'seasons' | 'progress'>): boolean {
  const { watched, total } = getMediaProgress(item);

  return total > 0 && watched >= total;
}

export function getMediaStatus(item: Pick<MediaItem, 'seasons' | 'progress'>): MediaStatus {
  const { watched, total } = getMediaProgress(item);

  if (total === 0 || watched === 0) {
    return 'pending';
  }

  return watched >= total ? 'completed' : 'watching';
}

export function toggleEpisode(progress: SeasonProgress[], season: Season, episodeNumber: number): SeasonProgress[] {
  if (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > season.episodeCount) {
    return progress.map((entry) => ({ ...entry, watchedEpisodes: [...entry.watchedEpisodes] }));
  }

  const watched = new Set(validEpisodes(episodesForSeason(progress, season.number), season.episodeCount));

  if (watched.has(episodeNumber)) {
    watched.delete(episodeNumber);
  } else {
    watched.add(episodeNumber);
  }

  const withoutSeason = progress
    .filter((entry) => entry.seasonNumber !== season.number)
    .map((entry) => ({ ...entry, watchedEpisodes: [...entry.watchedEpisodes] }));

  if (watched.size === 0) {
    return sortProgress(withoutSeason);
  }

  return sortProgress([
    ...withoutSeason,
    { seasonNumber: season.number, watchedEpisodes: [...watched].sort((a, b) => a - b) },
  ]);
}

export function setSeasonWatched(progress: SeasonProgress[], season: Season, watched: boolean): SeasonProgress[] {
  const others = progress
    .filter((entry) => entry.seasonNumber !== season.number)
    .map((entry) => ({ ...entry, watchedEpisodes: [...entry.watchedEpisodes] }));

  if (!watched || season.episodeCount <= 0) {
    return sortProgress(others);
  }

  const episodes = Array.from({ length: season.episodeCount }, (_, index) => index + 1);

  return sortProgress([...others, { seasonNumber: season.number, watchedEpisodes: episodes }]);
}

export function setAllWatched(
  seasons: Season[],
  watched: boolean,
  progress: SeasonProgress[] = [],
): SeasonProgress[] {
  const seasonNumbers = new Set(seasons.map((season) => season.number));
  const others = progress
    .filter((entry) => !seasonNumbers.has(entry.seasonNumber))
    .map((entry) => ({ ...entry, watchedEpisodes: [...entry.watchedEpisodes] }));

  if (!watched) {
    return sortProgress(others);
  }

  const completed = seasons
    .filter((season) => season.episodeCount > 0)
    .map<SeasonProgress>((season) => ({
      seasonNumber: season.number,
      watchedEpisodes: Array.from({ length: season.episodeCount }, (_, index) => index + 1),
    }));

  return sortProgress([...others, ...completed]);
}
