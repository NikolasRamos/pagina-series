export type MediaType = 'anime' | 'serie' | 'movie';

export type MediaSource = 'tmdb' | 'anilist';

/** Estado derivado del progreso, nunca se guarda en disco. */
export type MediaStatus = 'pending' | 'watching' | 'completed';

/** Perfil local: sólo un nombre, sin credenciales ni servidor. */
export interface Profile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  /** Id del perfil dueño de la carpeta. */
  userId: string;
  name: string;
  createdAt: string;
}

export interface Season {
  number: number;
  name: string;
  episodeCount: number;
  isSpecial: boolean;
}

export interface SeasonProgress {
  seasonNumber: number;
  /** Capítulos vistos, 1-based, sin duplicados y ordenados. */
  watchedEpisodes: number[];
}

export interface ProgressSummary {
  watched: number;
  total: number;
  percentage: number;
}

export interface MediaItem {
  id: string;
  /** Id del perfil dueño del título. */
  userId: string;
  source: MediaSource;
  sourceId: string;
  type: MediaType;
  title: string;
  posterUrl: string | null;
  year: number | null;
  synopsis: string;
  folderId: string | null;
  /** Marca de favorito, independiente de la carpeta. */
  isFavorite: boolean;
  /** Posición manual dentro del perfil; se usa con el orden personalizado. */
  position: number;
  seasons: Season[];
  progress: SeasonProgress[];
  addedAt: string;
  updatedAt: string;
}

/** Resultado liviano del buscador, sin temporadas (se piden al agregar). */
export interface SearchResult {
  key: string;
  source: MediaSource;
  sourceId: string;
  type: MediaType;
  title: string;
  posterUrl: string | null;
  year: number | null;
  synopsis: string;
}

/** Título listo para guardar, con el desglose de temporadas. */
export interface MediaDraft extends Omit<SearchResult, 'key'> {
  seasons: Season[];
}

export type TypeFilter = 'all' | MediaType;
export type StatusFilter = 'all' | MediaStatus;
export type SourceFilter = 'all' | MediaSource;

/**
 * `custom` respeta la posición manual (arrastrar y soltar); el resto son
 * ordenamientos derivados.
 */
export type SortOption = 'custom' | 'title' | 'release' | 'added' | 'activity';

export interface LibraryFilters {
  type: TypeFilter;
  status: StatusFilter;
  query: string;
  sort: SortOption;
}

export type LibraryView =
  | { kind: 'all' }
  | { kind: 'favorites' }
  | { kind: 'unfiled' }
  | { kind: 'folder'; folderId: string };
