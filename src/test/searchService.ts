import { vi } from 'vitest';

import type { MediaSearchService } from '../services/search';

export function createMockSearchService(
  overrides: Partial<MediaSearchService> = {},
): MediaSearchService {
  return {
    sources: { tmdb: true, anilist: true },
    search: vi.fn().mockResolvedValue([]),
    getDetails: vi.fn().mockRejectedValue(new Error('getDetails no configurado')),
    ...overrides,
  };
}
