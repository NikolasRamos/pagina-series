import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SearchServiceError, type MediaSearchService } from '../../services/search';
import type { AddMediaInput } from '../../services/media';
import type { MediaItem } from '../../types';
import {
  makeFolder,
  makeMediaDraft,
  makeMediaItem,
  makeSearchResult,
  makeSeason,
} from '../../test/factories';
import { createMockSearchService } from '../../test/searchService';
import { SearchDialog } from './SearchDialog';

const FOLDER = makeFolder({ name: 'Animes 2026' });
const RESULT = makeSearchResult({
  key: 'anilist:154587',
  source: 'anilist',
  sourceId: '154587',
  type: 'anime',
  title: 'Frieren',
  year: 2023,
});

const MOVIE_RESULT = makeSearchResult({
  key: 'tmdb:movie:155',
  source: 'tmdb',
  sourceId: '155',
  type: 'movie',
  title: 'El caballero oscuro',
  year: 2008,
});

function renderDialog(
  searchService: MediaSearchService = createMockSearchService(),
  onAdd: (input: AddMediaInput) => Promise<MediaItem> = vi.fn().mockResolvedValue(makeMediaItem()),
) {
  const onClose = vi.fn();

  render(
    <SearchDialog
      open
      onClose={onClose}
      searchService={searchService}
      folders={[FOLDER]}
      onAdd={onAdd}
      debounceMs={10}
    />,
  );

  return { searchService, onAdd, onClose };
}

async function typeQuery(query: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Buscar series, animes o películas'), query);
  return user;
}

describe('SearchDialog', () => {
  it('muestra el estado inicial y pide al menos dos letras', () => {
    renderDialog();

    expect(screen.getByRole('dialog', { name: 'Buscar y agregar' })).toBeInTheDocument();
    expect(screen.getByText('Buscá tu próxima obsesión')).toBeInTheDocument();
  });

  it('deshabilita TMDB cuando falta la API key', () => {
    renderDialog(createMockSearchService({ sources: { tmdb: false, anilist: true } }));

    expect(screen.getByRole('button', { name: 'TMDB' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'AniList' })).toBeEnabled();
    expect(screen.getByText(/TMDB está desactivado/)).toBeInTheDocument();
  });

  it('busca con debounce y lista los resultados con tipo y fuente', async () => {
    const search = vi.fn().mockResolvedValue([RESULT]);
    renderDialog(createMockSearchService({ search }));

    await typeQuery('frieren');

    await waitFor(() => {
      expect(search).toHaveBeenCalledTimes(1);
    });

    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'frieren', source: 'all' }),
    );
    expect(await screen.findByText('Frieren')).toBeInTheDocument();
    expect(screen.getByText('Anime')).toBeInTheDocument();
    expect(within(screen.getByRole('listitem')).getByText('AniList')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar Frieren' })).toBeInTheDocument();
  });

  it('muestra y agrega películas con su tipo', async () => {
    const draft = makeMediaDraft({
      source: 'tmdb',
      sourceId: '155',
      type: 'movie',
      title: 'El caballero oscuro',
      seasons: [makeSeason(1, 1, { name: 'Película' })],
    });
    const getDetails = vi.fn().mockResolvedValue(draft);
    const search = vi.fn().mockResolvedValue([MOVIE_RESULT]);
    const { onAdd } = renderDialog(createMockSearchService({ search, getDetails }));

    const user = await typeQuery('batman');

    expect(await screen.findByText('El caballero oscuro')).toBeInTheDocument();
    expect(screen.getByText('Película')).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Agregar El caballero oscuro' }));

    await waitFor(() => {
      expect(getDetails).toHaveBeenCalledWith(
        expect.objectContaining({ source: 'tmdb', sourceId: '155', type: 'movie' }),
      );
      expect(onAdd).toHaveBeenCalledWith({ ...draft, folderId: null });
    });
  });

  it('vuelve a buscar al cambiar la fuente', async () => {
    const search = vi.fn().mockResolvedValue([RESULT]);
    renderDialog(createMockSearchService({ search }));

    const user = await typeQuery('frieren');
    await screen.findByText('Frieren');

    await user.click(screen.getByRole('button', { name: 'AniList' }));

    await waitFor(() => {
      expect(search).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: 'frieren', source: 'anilist' }),
      );
    });
  });

  it('pide el detalle y agrega el título en la carpeta elegida', async () => {
    const draft = makeMediaDraft({ title: 'Frieren', type: 'anime' });
    const getDetails = vi.fn().mockResolvedValue(draft);
    const search = vi.fn().mockResolvedValue([RESULT]);
    const { onAdd } = renderDialog(createMockSearchService({ search, getDetails }));

    const user = await typeQuery('frieren');
    await user.selectOptions(screen.getByLabelText('Guardar en'), FOLDER.id);
    await user.click(await screen.findByRole('button', { name: 'Agregar Frieren' }));

    await waitFor(() => {
      expect(getDetails).toHaveBeenCalledWith(
        expect.objectContaining({ source: 'anilist', sourceId: '154587' }),
      );
      expect(onAdd).toHaveBeenCalledWith({ ...draft, folderId: FOLDER.id });
    });

    expect(await screen.findByRole('button', { name: 'Frieren agregado' })).toBeInTheDocument();
  });

  it('guarda sin carpeta por defecto', async () => {
    const draft = makeMediaDraft({ title: 'Frieren', type: 'anime' });
    const search = vi.fn().mockResolvedValue([RESULT]);
    const { onAdd } = renderDialog(
      createMockSearchService({ search, getDetails: vi.fn().mockResolvedValue(draft) }),
    );

    const user = await typeQuery('frieren');
    await user.click(await screen.findByRole('button', { name: 'Agregar Frieren' }));

    await waitFor(() => {
      expect(onAdd).toHaveBeenCalledWith({ ...draft, folderId: null });
    });
  });

  it('muestra el error del buscador y permite reintentar', async () => {
    const search = vi
      .fn()
      .mockRejectedValueOnce(new SearchServiceError('NETWORK', 'sin red'))
      .mockResolvedValueOnce([RESULT]);
    renderDialog(createMockSearchService({ search }));

    await typeQuery('frieren');

    expect(
      await screen.findByText(
        'No pudimos conectar con el buscador. Revisá tu internet o probá de nuevo en unos minutos.',
      ),
    ).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Frieren')).toBeInTheDocument();
  });

  it('avisa cuando no hay resultados', async () => {
    renderDialog(createMockSearchService({ search: vi.fn().mockResolvedValue([]) }));

    await typeQuery('no existe');

    expect(await screen.findByText('Sin resultados')).toBeInTheDocument();
    expect(screen.getByText(/No encontramos “no existe”/)).toBeInTheDocument();
  });

  it('muestra el error del repositorio al no poder agregar', async () => {
    const search = vi.fn().mockResolvedValue([RESULT]);
    const onAdd = vi.fn().mockRejectedValue(new Error('boom'));
    renderDialog(createMockSearchService({ search, getDetails: vi.fn().mockResolvedValue(makeMediaDraft()) }), onAdd);

    const user = await typeQuery('frieren');
    await user.click(await screen.findByRole('button', { name: 'Agregar Frieren' }));

    const dialog = screen.getByRole('dialog', { name: 'Buscar y agregar' });

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No pudimos agregar el título. Intentá de nuevo.',
    );
  });
});
