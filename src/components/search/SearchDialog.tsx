import { Check, Clapperboard, Loader2, Search, SearchX, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { cn } from '../../lib/cn';
import { MediaRepositoryError, type AddMediaInput } from '../../services/media';
import { SearchServiceError, type MediaSearchService } from '../../services/search';
import type { Folder, MediaItem, SearchResult, SourceFilter } from '../../types';
import { SourceBadge, TypeBadge } from '../ui/Badges';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface SearchDialogProps {
  open: boolean;
  onClose: () => void;
  searchService: MediaSearchService;
  folders: Folder[];
  onAdd: (input: AddMediaInput) => Promise<MediaItem>;
  /** Carpeta activa: se preselecciona al abrir el buscador. */
  defaultFolderId?: string | null;
  debounceMs?: number;
}

type SearchState = 'idle' | 'loading' | 'error';

const SOURCE_OPTIONS = [
  { value: 'all', label: 'Todo' },
  { value: 'tmdb', label: 'TMDB' },
  { value: 'anilist', label: 'AniList' },
] satisfies ReadonlyArray<{ value: SourceFilter; label: string }>;

function describeSearchError(error: unknown): string {
  if (error instanceof SearchServiceError) {
    switch (error.code) {
      case 'NETWORK':
        return 'No pudimos conectar con el buscador. Revisá tu internet o probá de nuevo en unos minutos.';
      case 'TMDB_ERROR':
        return 'TMDB no respondió bien. Probá de nuevo en unos segundos.';
      case 'ANILIST_ERROR':
        return 'AniList no respondió bien. Probá de nuevo en unos segundos.';
      case 'MISSING_API_KEY':
        return 'Falta configurar la API key de TMDB.';
    }
  }

  return 'No pudimos buscar. Intentá de nuevo.';
}

function describeAddError(error: unknown): string {
  if (error instanceof MediaRepositoryError) {
    return error.message;
  }

  if (error instanceof SearchServiceError) {
    return describeSearchError(error);
  }

  return 'No pudimos agregar el título. Intentá de nuevo.';
}

function ResultPoster({ result }: { result: SearchResult }) {
  if (result.posterUrl !== null) {
    return (
      <img
        src={result.posterUrl}
        alt=""
        loading="lazy"
        className="h-[92px] w-[62px] shrink-0 rounded-lg border border-line/10 object-cover"
      />
    );
  }

  return (
    <span className="grid h-[92px] w-[62px] shrink-0 place-items-center rounded-lg border border-line/10 bg-surface-800">
      <Clapperboard className="h-5 w-5 text-zinc-600" aria-hidden />
    </span>
  );
}

export function SearchDialog({
  open,
  onClose,
  searchService,
  folders,
  onAdd,
  defaultFolderId = null,
  debounceMs = 350,
}: SearchDialogProps) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<SourceFilter>('all');
  const [folderId, setFolderId] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchState, setSearchState] = useState<SearchState>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [addedKeys, setAddedKeys] = useState<ReadonlySet<string>>(new Set());
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [retryNonce, setRetryNonce] = useState(0);

  const debouncedQuery = useDebouncedValue(open ? query.trim() : '', debounceMs);
  const tmdbAvailable = searchService.sources.tmdb;

  useEffect(() => {
    if (open) {
      setFolderId(defaultFolderId ?? '');
      return;
    }

    setQuery('');
    setSource('all');
    setFolderId('');
    setResults([]);
    setSearchState('idle');
    setSearchError(null);
    setAddedKeys(new Set());
    setAddingKey(null);
    setAddErrors({});
  }, [open, defaultFolderId]);

  useEffect(() => {
    if (!open || debouncedQuery.length < 2) {
      if (debouncedQuery.length < 2) {
        setResults([]);
        setSearchState('idle');
        setSearchError(null);
      }
      return;
    }

    const controller = new AbortController();
    let active = true;

    setSearchState('loading');
    setSearchError(null);

    searchService
      .search({ query: debouncedQuery, source, signal: controller.signal })
      .then((nextResults) => {
        if (!active) {
          return;
        }

        setResults(nextResults);
        setSearchState('idle');
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof Error && error.name === 'AbortError')) {
          return;
        }

        setResults([]);
        setSearchState('error');
        setSearchError(describeSearchError(error));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open, debouncedQuery, source, searchService, retryNonce]);

  async function handleAdd(result: SearchResult) {
    setAddingKey(result.key);
    setAddErrors((current) => {
      const next = { ...current };
      delete next[result.key];
      return next;
    });

    try {
      const draft = await searchService.getDetails(result);
      await onAdd({ ...draft, folderId: folderId === '' ? null : folderId });
      setAddedKeys((current) => new Set(current).add(result.key));
    } catch (error) {
      setAddErrors((current) => ({ ...current, [result.key]: describeAddError(error) }));
    } finally {
      setAddingKey(null);
    }
  }

  return (
    <Modal open={open} label="Buscar y agregar" onClose={onClose} className="sm:max-w-3xl">
      <div className="flex max-h-[92vh] flex-col">
        <div className="space-y-4 border-b border-line/[0.07] p-5 pr-14">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Buscar y agregar</h2>
            <p className="mt-0.5 text-sm text-zinc-400">
              Series y películas desde TMDB, animes desde AniList. Se normalizan al mismo tracker.
            </p>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
              aria-hidden
            />
            <input
              type="search"
              autoFocus
              aria-label="Buscar series, animes o películas"
              placeholder="Ej. Frieren, Dark, Dune…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="focus-ring w-full rounded-xl border border-line/10 bg-surface-900/80 py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-600 hover:border-line/20"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Filtrar por fuente"
              className="flex items-center gap-1 rounded-xl border border-line/10 bg-surface-900/60 p-1"
            >
              {SOURCE_OPTIONS.map((option) => {
                const disabled = option.value === 'tmdb' && !tmdbAvailable;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={source === option.value}
                    disabled={disabled}
                    title={disabled ? 'Configurá VITE_TMDB_API_KEY para usar TMDB' : undefined}
                    onClick={() => setSource(option.value)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40',
                      source === option.value
                        ? 'bg-brand-600 text-white shadow'
                        : 'text-zinc-400 hover:text-zinc-200',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="search-folder" className="text-xs font-medium text-zinc-500">
                Guardar en
              </label>
              <select
                id="search-folder"
                aria-label="Guardar en"
                value={folderId}
                onChange={(event) => setFolderId(event.target.value)}
                className="focus-ring rounded-xl border border-line/10 bg-surface-900/80 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-line/20"
              >
                <option value="">Sin carpeta</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!tmdbAvailable ? (
            <p className="rounded-xl border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2 text-xs text-amber-200/90">
              TMDB está desactivado: configurá <code className="font-mono">VITE_TMDB_API_KEY</code>.
              Mientras tanto podés buscar y agregar animes desde AniList.
            </p>
          ) : null}
        </div>

        <div className="scrollbar-thin min-h-[280px] flex-1 overflow-y-auto p-5">
          {debouncedQuery.length < 2 ? (
            <div className="grid min-h-[240px] place-items-center text-center animate-fade-in">
              <div className="max-w-sm space-y-2">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line/10 bg-overlay/[0.03]">
                  <Search className="h-6 w-6 text-brand-300" aria-hidden />
                </span>
                <h3 className="text-base font-semibold text-zinc-100">Buscá tu próxima obsesión</h3>
                <p className="text-sm text-zinc-400">
                  Escribí al menos 2 letras. Podés mezclar resultados de TMDB y AniList o filtrar
                  por fuente.
                </p>
              </div>
            </div>
          ) : null}

          {searchState === 'loading' ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-sm text-zinc-400">
              <Loader2 className="h-6 w-6 animate-spin text-brand-400" aria-hidden />
              Buscando “{debouncedQuery}”…
            </div>
          ) : null}

          {searchState === 'error' && searchError !== null ? (
            <div className="grid min-h-[240px] place-items-center text-center">
              <div className="max-w-sm space-y-3">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-rose-500/20 bg-rose-500/10">
                  <WifiOff className="h-6 w-6 text-rose-300" aria-hidden />
                </span>
                <div role="alert" className="text-sm text-rose-200">
                  {searchError}
                </div>
                <Button variant="secondary" onClick={() => setRetryNonce((current) => current + 1)}>
                  Reintentar
                </Button>
              </div>
            </div>
          ) : null}

          {searchState === 'idle' && debouncedQuery.length >= 2 && results.length === 0 ? (
            <div className="grid min-h-[240px] place-items-center text-center animate-fade-in">
              <div className="max-w-sm space-y-2">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line/10 bg-overlay/[0.03]">
                  <SearchX className="h-6 w-6 text-zinc-500" aria-hidden />
                </span>
                <h3 className="text-base font-semibold text-zinc-100">Sin resultados</h3>
                <p className="text-sm text-zinc-400">
                  No encontramos “{debouncedQuery}”. Probá con otro nombre o cambiá la fuente.
                </p>
              </div>
            </div>
          ) : null}

          {searchState === 'idle' && results.length > 0 ? (
            <ul className="space-y-2.5">
              {results.map((result) => {
                const isAdded = addedKeys.has(result.key);
                const isAdding = addingKey === result.key;
                const addError = addErrors[result.key];

                return (
                  <li
                    key={result.key}
                    className="flex gap-3 rounded-2xl border border-line/[0.07] bg-surface-900/60 p-3 animate-fade-in"
                  >
                    <ResultPoster result={result} />

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-center gap-1.5">
                        <TypeBadge type={result.type} />
                        <SourceBadge source={result.source} />
                        <span className="text-[11px] text-zinc-500">{result.year ?? 'Sin año'}</span>
                      </div>
                      <h3 className="mt-1 truncate text-sm font-semibold text-zinc-100">
                        {result.title}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                        {result.synopsis.length > 0 ? result.synopsis : 'Sin sinopsis disponible.'}
                      </p>

                      {addError !== undefined ? (
                        <p role="alert" className="mt-1.5 text-xs text-rose-300">
                          {addError}
                        </p>
                      ) : null}

                      <div className="mt-2 flex justify-end">
                        <Button
                          size="sm"
                          variant={isAdded ? 'secondary' : 'primary'}
                          disabled={isAdded || isAdding}
                          aria-label={isAdded ? `${result.title} agregado` : `Agregar ${result.title}`}
                          onClick={() => {
                            void handleAdd(result);
                          }}
                        >
                          {isAdding ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          ) : isAdded ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
                          ) : null}
                          {isAdded ? 'Agregado' : 'Agregar'}
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
