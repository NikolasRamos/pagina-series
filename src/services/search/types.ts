import type { MediaDraft, SearchResult, SourceFilter } from '../../types';

export type SearchErrorCode = 'MISSING_API_KEY' | 'TMDB_ERROR' | 'ANILIST_ERROR' | 'NETWORK';

export class SearchServiceError extends Error {
  readonly code: SearchErrorCode;
  readonly status: number | undefined;

  constructor(code: SearchErrorCode, message: string, options: { status?: number } = {}) {
    super(message);
    this.name = 'SearchServiceError';
    this.code = code;
    this.status = options.status;
  }
}

export interface SearchOptions {
  query: string;
  source: SourceFilter;
  signal?: AbortSignal;
}

export interface MediaSearchService {
  /** Permite a la UI avisar cuando falta configurar una fuente. */
  readonly sources: { tmdb: boolean; anilist: boolean };
  search(options: SearchOptions): Promise<SearchResult[]>;
  getDetails(result: Pick<SearchResult, 'source' | 'sourceId' | 'type'>): Promise<MediaDraft>;
}
