import type { MediaDraft, SearchResult } from '../../types';
import { getAniListDetails, searchAniList } from './anilistClient';
import { getTmdbDetails, searchTmdb } from './tmdbClient';
import { SearchServiceError, type MediaSearchService, type SearchOptions } from './types';

export interface UnifiedSearchServiceOptions {
  tmdbApiKey?: string;
  fetchImpl?: typeof fetch;
  tmdbLanguage?: string;
}

export function createUnifiedSearchService(
  options: UnifiedSearchServiceOptions = {},
): MediaSearchService {
  const fetchImpl = options.fetchImpl ?? fetch;
  const tmdbApiKey = options.tmdbApiKey?.trim() ?? '';
  const tmdbEnabled = tmdbApiKey.length > 0;
  const language = options.tmdbLanguage ?? 'es-ES';

  return {
    sources: { tmdb: tmdbEnabled, anilist: true },

    async search({ query, source, signal }: SearchOptions): Promise<SearchResult[]> {
      const cleanQuery = query.trim();

      if (cleanQuery.length < 2) {
        return [];
      }

      const requests: Array<Promise<SearchResult[]>> = [];

      if (tmdbEnabled && source !== 'anilist') {
        requests.push(
          searchTmdb(cleanQuery, { apiKey: tmdbApiKey, fetchImpl, language, signal }),
        );
      }

      if (source !== 'tmdb') {
        requests.push(searchAniList(cleanQuery, { fetchImpl, signal }));
      }

      if (requests.length === 0) {
        return [];
      }

      const settled = await Promise.allSettled(requests);
      const results = settled
        .filter(
          (result): result is PromiseFulfilledResult<SearchResult[]> =>
            result.status === 'fulfilled',
        )
        .flatMap((result) => result.value);

      if (results.length > 0) {
        return results;
      }

      const failure = settled.find(
        (result): result is PromiseRejectedResult => result.status === 'rejected',
      );

      if (failure !== undefined) {
        throw failure.reason;
      }

      return [];
    },

    async getDetails(
      result: Pick<SearchResult, 'source' | 'sourceId' | 'type'>,
    ): Promise<MediaDraft> {
      if (result.source === 'tmdb') {
        if (!tmdbEnabled) {
          throw new SearchServiceError(
            'MISSING_API_KEY',
            'Configurá VITE_TMDB_API_KEY para agregar títulos de TMDB.',
          );
        }

        return getTmdbDetails(result, {
          apiKey: tmdbApiKey,
          fetchImpl,
          language,
        });
      }

      return getAniListDetails(result.sourceId, { fetchImpl });
    },
  };
}
