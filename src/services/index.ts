import { createLocalAuthService } from './auth';
import { createLocalMediaRepository } from './media';
import { createUnifiedSearchService } from './search';

/** Composition root: único lugar que conoce las implementaciones concretas. */
export const authService = createLocalAuthService();

export const mediaRepository = createLocalMediaRepository();

export const searchService = createUnifiedSearchService({
  tmdbApiKey: import.meta.env.VITE_TMDB_API_KEY,
});
