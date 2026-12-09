import type { LibraryFilters, LibraryView, MediaItem, SortOption } from '../types';
import { getMediaStatus } from './progress';

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  type: 'all',
  status: 'all',
  query: '',
  sort: 'custom',
};

export function matchesView(item: MediaItem, view: LibraryView): boolean {
  switch (view.kind) {
    case 'all':
      return true;
    case 'favorites':
      return item.isFavorite;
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

function compareTitles(a: MediaItem, b: MediaItem): number {
  return (
    a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }) ||
    a.addedAt.localeCompare(b.addedAt) ||
    a.id.localeCompare(b.id)
  );
}

/** Pone primero los títulos con año y ordena los más nuevos primero. */
function compareRelease(a: MediaItem, b: MediaItem): number {
  if (a.year === null && b.year === null) {
    return compareTitles(a, b);
  }

  if (a.year === null) {
    return 1;
  }

  if (b.year === null) {
    return -1;
  }

  return b.year - a.year || compareTitles(a, b);
}

export function sortMedia(items: MediaItem[], sort: SortOption): MediaItem[] {
  const sorted = [...items];

  switch (sort) {
    case 'custom':
      return sorted.sort(
        (a, b) => a.position - b.position || a.addedAt.localeCompare(b.addedAt) || compareTitles(a, b),
      );
    case 'title':
      return sorted.sort(compareTitles);
    case 'release':
      return sorted.sort(compareRelease);
    case 'added':
      return sorted.sort(
        (a, b) => b.addedAt.localeCompare(a.addedAt) || compareTitles(a, b),
      );
    case 'activity':
      return sorted.sort(
        (a, b) => b.updatedAt.localeCompare(a.updatedAt) || compareTitles(a, b),
      );
  }
}

export function sortMediaByActivity(items: MediaItem[]): MediaItem[] {
  return sortMedia(items, 'activity');
}
