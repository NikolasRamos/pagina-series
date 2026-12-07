import type { LibraryFilters, LibraryView, MediaItem } from '../types';
import { getMediaStatus } from './progress';

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  type: 'all',
  status: 'all',
  query: '',
};

export function matchesView(item: MediaItem, view: LibraryView): boolean {
  switch (view.kind) {
    case 'all':
      return true;
    case 'unfiled':
      return item.folderId === null;
    case 'folder':
      return item.folderId === view.folderId;
  }
}

export function filterMedia(
  items: MediaItem[],
  view: LibraryView,
  filters: LibraryFilters,
): MediaItem[] {
  const query = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    if (!matchesView(item, view)) {
      return false;
    }

    if (filters.type !== 'all' && item.type !== filters.type) {
      return false;
    }

    if (filters.status !== 'all' && getMediaStatus(item) !== filters.status) {
      return false;
    }

    if (query.length > 0 && !item.title.toLowerCase().includes(query)) {
      return false;
    }

    return true;
  });
}

export function countMediaForView(items: MediaItem[], view: LibraryView): number {
  return items.filter((item) => matchesView(item, view)).length;
}

export function sortMediaByActivity(items: MediaItem[]): MediaItem[] {
  return [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
