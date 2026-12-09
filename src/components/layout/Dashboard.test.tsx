import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LibraryProvider } from '../../context/LibraryContext';
import type { MediaRepository } from '../../services/media';
import type { MediaSearchService } from '../../services/search';
import type { Profile } from '../../types';
import { makeMediaDraft, makeSearchResult, makeSeason } from '../../test/factories';
import { createMockSearchService } from '../../test/searchService';
import { createTestServices } from '../../test/services';
import { Dashboard } from './Dashboard';

let repository: MediaRepository;
let profile: Profile;
let userId: string;

beforeEach(async () => {
  const created = await createTestServices({
    now: () => '2026-01-01T00:00:00.000Z',
  });
  repository = created.services.media;
  profile = await created.services.profiles.createProfile({ name: 'Nikolas' });
  userId = profile.id;
});

function renderDashboard({
  searchService = createMockSearchService(),
  onOpenProfiles = vi.fn(),
}: {
  searchService?: MediaSearchService;
  onOpenProfiles?: () => void;
} = {}) {
  render(
    <LibraryProvider userId={userId} repository={repository}>
      <Dashboard profile={profile} searchService={searchService} onOpenProfiles={onOpenProfiles} />
    </LibraryProvider>,
  );

  return { onOpenProfiles, searchService };
}

async function seedMedia(title: string, overrides: Parameters<typeof makeMediaDraft>[0] = {}) {
  return repository.addMedia(userId, makeMediaDraft({ title, ...overrides }));
}

describe('Dashboard', () => {
  it('lista los títulos guardados con su progreso', async () => {
    const item = await seedMedia('Frieren', {
      type: 'anime',
      seasons: [makeSeason(1, 4)],
    });
    await repository.toggleEpisode(userId, item.id, 1, 1);
    await seedMedia('Dark', { type: 'serie' });

    renderDashboard();

    expect(await screen.findByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir Dark' })).toBeInTheDocument();
    expect(screen.getByText('2 títulos guardados')).toBeInTheDocument();
    expect(screen.getByText('1/4')).toBeInTheDocument();
  });

  it('muestra el estado vacío cuando no hay títulos', async () => {
    renderDashboard();

    expect(await screen.findByText('Tu lista está vacía')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buscar y agregar' })).toBeInTheDocument();
  });

  it('filtra por tipo y por estado', async () => {
    const anime = await seedMedia('Frieren', {
      type: 'anime',
      seasons: [makeSeason(1, 2)],
    });
    await repository.setAllWatched(userId, anime.id, true);
    await seedMedia('Dark', { type: 'serie' });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('button', { name: 'Abrir Frieren' });

    await user.click(screen.getByRole('button', { name: 'Tipo: Animes' }));

    expect(screen.getByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Dark' })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Estado'), 'completed');
    expect(screen.getByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Estado'), 'pending');
    expect(await screen.findByText('Nada por acá')).toBeInTheDocument();
  });

  it('muestra películas, su estado y las filtra por tipo', async () => {
    await seedMedia('Dune', {
      type: 'movie',
      seasons: [makeSeason(1, 1, { name: 'Película' })],
    });
    await seedMedia('Dark', { type: 'serie' });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('button', { name: 'Abrir Dune' });

    expect(screen.getByText('No vista')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tipo: Películas' }));

    expect(screen.getByRole('button', { name: 'Abrir Dune' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Dark' })).not.toBeInTheDocument();
  });

  it('busca dentro de la lista local', async () => {
    await seedMedia('Frieren', { type: 'anime' });
    await seedMedia('Dark', { type: 'serie' });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('button', { name: 'Abrir Frieren' });

    await user.type(screen.getByLabelText('Buscar en mi lista'), 'dar');

    expect(screen.getByRole('button', { name: 'Abrir Dark' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Frieren' })).not.toBeInTheDocument();
  });

  it('abre el detalle y actualiza el progreso al tildar un capítulo', async () => {
    await seedMedia('Frieren', { type: 'anime', seasons: [makeSeason(1, 4)] });

    const user = userEvent.setup();
    renderDashboard();
    await user.click(await screen.findByRole('button', { name: 'Abrir Frieren' }));

    const dialog = screen.getByRole('dialog', { name: 'Frieren' });
    expect(within(dialog).getByText('0 / 4 caps · 0%')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Capítulo 2 de Temporada 1' }));

    expect(await within(dialog).findByText('1 / 4 caps · 25%')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Capítulo 2 de Temporada 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('marca la serie completa desde el detalle', async () => {
    await seedMedia('Frieren', { type: 'anime', seasons: [makeSeason(1, 3)] });

    const user = userEvent.setup();
    renderDashboard();
    await user.click(await screen.findByRole('button', { name: 'Abrir Frieren' }));

    const dialog = screen.getByRole('dialog', { name: 'Frieren' });
    await user.click(within(dialog).getByRole('button', { name: 'Marcar serie completa' }));

    expect(await within(dialog).findByText('3 / 3 caps · 100%')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Desmarcar serie completa' })).toBeInTheDocument();
    expect(await screen.findByText('3/3')).toBeInTheDocument();
  });

  it('crea, renombra y elimina carpetas', async () => {
    const user = userEvent.setup();
    renderDashboard();

    await user.click(await screen.findByRole('button', { name: 'Nueva carpeta' }));
    await user.type(screen.getByLabelText('Nombre de la carpeta'), 'Animes 2026');
    await user.click(screen.getByRole('button', { name: 'Crear carpeta' }));

    expect(await screen.findByRole('button', { name: 'Animes 2026' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Renombrar Animes 2026' }));
    const renameInput = screen.getByLabelText('Nombre de la carpeta');
    await user.clear(renameInput);
    await user.type(renameInput, 'Animes 2027');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByRole('button', { name: 'Animes 2027' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Eliminar Animes 2027' }));
    expect(screen.getByRole('dialog', { name: 'Eliminar carpeta' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Animes 2027' })).not.toBeInTheDocument();
    });
  });

  it('navega a una carpeta y muestra solo sus títulos', async () => {
    const folder = await repository.createFolder(userId, { name: 'Animes 2026' });
    await repository.addMedia(userId, {
      ...makeMediaDraft({ title: 'Frieren', type: 'anime' }),
      folderId: folder.id,
    });
    await seedMedia('Dark', { type: 'serie' });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('button', { name: 'Abrir Frieren' });

    await user.click(screen.getByRole('button', { name: 'Animes 2026' }));

    expect(screen.getByRole('heading', { name: 'Animes 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Dark' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Agregar título' }));
    const dialog = screen.getByRole('dialog', { name: 'Buscar y agregar' });

    expect(within(dialog).getByLabelText('Guardar en')).toHaveValue(folder.id);
  });

  it('busca en TMDB/AniList y agrega el título a una carpeta', async () => {
    const folder = await repository.createFolder(userId, { name: 'Animes 2026' });
    const result = makeSearchResult({
      key: 'anilist:154587',
      source: 'anilist',
      sourceId: '154587',
      type: 'anime',
      title: 'Frieren',
      year: 2023,
    });
    const draft = makeMediaDraft({
      source: 'anilist',
      sourceId: '154587',
      type: 'anime',
      title: 'Frieren',
      year: 2023,
    });
    const searchService = createMockSearchService({
      search: vi.fn().mockResolvedValue([result]),
      getDetails: vi.fn().mockResolvedValue(draft),
    });

    const user = userEvent.setup();
    renderDashboard({ searchService });

    await user.click(await screen.findByRole('button', { name: 'Agregar título' }));
    const dialog = screen.getByRole('dialog', { name: 'Buscar y agregar' });

    await user.type(within(dialog).getByLabelText('Buscar series, animes o películas'), 'frieren');
    await user.selectOptions(within(dialog).getByLabelText('Guardar en'), folder.id);
    await user.click(await within(dialog).findByRole('button', { name: 'Agregar Frieren' }));

    expect(
      await within(dialog).findByRole('button', { name: 'Frieren agregado' }),
    ).toBeInTheDocument();

    expect(await repository.listMedia(userId)).toMatchObject([
      { title: 'Frieren', folderId: folder.id },
    ]);

    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));

    expect(await screen.findByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
  });

  it('elimina un título desde el detalle', async () => {
    await seedMedia('Frieren', { type: 'anime' });

    const user = userEvent.setup();
    renderDashboard();
    await user.click(await screen.findByRole('button', { name: 'Abrir Frieren' }));

    const dialog = screen.getByRole('dialog', { name: 'Frieren' });
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar de mi lista' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sí, eliminar' }));

    expect(await screen.findByText('Tu lista está vacía')).toBeInTheDocument();
    await expect(repository.listMedia(userId)).resolves.toEqual([]);
  });

  it('marca un título como favorito desde la estrella y lo muestra en Favoritos', async () => {
    await seedMedia('Frieren', { type: 'anime' });

    const user = userEvent.setup();
    renderDashboard();
    const star = await screen.findByRole('button', { name: 'Agregar Frieren a favoritos' });

    await user.click(star);

    expect(
      await screen.findByRole('button', { name: 'Quitar Frieren de favoritos' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Favoritos' }));

    expect(screen.getByRole('heading', { name: 'Favoritos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
    await expect(repository.listMedia(userId)).resolves.toMatchObject([{ isFavorite: true }]);
  });

  it('abre el menú contextual y marca una película como vista', async () => {
    await seedMedia('Dune', {
      type: 'movie',
      seasons: [makeSeason(1, 1, { name: 'Película' })],
    });

    const user = userEvent.setup();
    renderDashboard();
    const card = await screen.findByRole('button', { name: 'Abrir Dune' });

    fireEvent.contextMenu(card);

    const menu = screen.getByRole('menu', { name: 'Acciones para Dune' });
    await user.click(within(menu).getByRole('menuitem', { name: 'Marcar como vista' }));

    expect(await screen.findByText('Vista')).toBeInTheDocument();
    expect(screen.queryByRole('menu', { name: 'Acciones para Dune' })).not.toBeInTheDocument();
  });

  it('elimina un título desde el menú contextual con confirmación', async () => {
    await seedMedia('Frieren', { type: 'anime' });

    const user = userEvent.setup();
    renderDashboard();
    const card = await screen.findByRole('button', { name: 'Abrir Frieren' });

    fireEvent.contextMenu(card);
    await user.click(
      within(screen.getByRole('menu', { name: 'Acciones para Frieren' })).getByRole('menuitem', {
        name: 'Eliminar de mi lista',
      }),
    );

    const dialog = screen.getByRole('dialog', { name: 'Eliminar título' });
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));

    expect(await screen.findByText('Tu lista está vacía')).toBeInTheDocument();
    await expect(repository.listMedia(userId)).resolves.toEqual([]);
  });

  it('ordena por título y por año de estreno', async () => {
    await seedMedia('Zeta', { year: 2019 });
    await seedMedia('Alfa', { year: 2024 });
    await seedMedia('Beta', { year: null });

    const user = userEvent.setup();
    renderDashboard();
    await screen.findByRole('button', { name: 'Abrir Zeta' });

    function cardTitles(): (string | null)[] {
      return screen
        .getAllByRole('button', { name: /^Abrir / })
        .map((button) => button.getAttribute('aria-label'));
    }

    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'title');
    expect(cardTitles()).toEqual(['Abrir Alfa', 'Abrir Beta', 'Abrir Zeta']);

    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'release');
    expect(cardTitles()).toEqual(['Abrir Alfa', 'Abrir Zeta', 'Abrir Beta']);
  });

  it('abre la gestión de perfiles desde la barra superior', async () => {
    const onOpenProfiles = vi.fn();
    const user = userEvent.setup();
    renderDashboard({ onOpenProfiles });

    await screen.findByText('Tu lista está vacía');
    await user.click(
      screen.getByRole('button', { name: `Perfiles, activo: ${profile.name}` }),
    );

    expect(onOpenProfiles).toHaveBeenCalledTimes(1);
  });
});
