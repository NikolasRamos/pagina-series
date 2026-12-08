import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Folder, MediaItem } from '../../types';
import { makeFolder, makeMediaItem, makeProgress, makeSeason } from '../../test/factories';
import { MediaDetailDrawer } from './MediaDetailDrawer';

const FOLDER = makeFolder({ name: 'Animes 2026' });

const ITEM = makeMediaItem({
  id: 'media-frieren',
  title: 'Frieren',
  type: 'anime',
  year: 2023,
  synopsis: 'Una maga elfa recorre el mundo.',
  seasons: [makeSeason(1, 4), makeSeason(2, 2)],
  progress: makeProgress({ 1: [1] }),
});

function renderDrawer({
  item = ITEM,
  folders = [FOLDER],
  handlers = {},
}: {
  item?: MediaItem;
  folders?: Folder[];
  handlers?: Partial<{
    onClose: () => void;
    onToggleEpisode: (seasonNumber: number, episodeNumber: number) => Promise<unknown>;
    onSetSeasonWatched: (seasonNumber: number, watched: boolean) => Promise<unknown>;
    onSetAllWatched: (watched: boolean) => Promise<unknown>;
    onMove: (folderId: string | null) => Promise<unknown>;
    onRemove: () => Promise<void>;
  }>;
} = {}) {
  const callbacks = {
    onClose: vi.fn(),
    onToggleEpisode: vi.fn().mockResolvedValue(undefined),
    onSetSeasonWatched: vi.fn().mockResolvedValue(undefined),
    onSetAllWatched: vi.fn().mockResolvedValue(undefined),
    onMove: vi.fn().mockResolvedValue(undefined),
    onRemove: vi.fn().mockResolvedValue(undefined),
    ...handlers,
  };

  render(
    <MediaDetailDrawer open item={item} folders={folders} {...callbacks} />,
  );

  return { ...callbacks, dialog: screen.getByRole('dialog', { name: item.title }) };
}

const MOVIE = makeMediaItem({
  id: 'media-dune',
  title: 'Dune',
  type: 'movie',
  year: 2021,
  synopsis: 'Paul Atreides en Arrakis.',
  seasons: [makeSeason(1, 1, { name: 'Película' })],
});

describe('MediaDetailDrawer · películas', () => {
  it('oculta las temporadas y muestra el estado como vista/no vista', () => {
    const { dialog } = renderDrawer({ item: MOVIE });

    expect(within(dialog).queryByRole('button', { name: 'Temporada 1' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('heading', { name: 'Temporadas' })).not.toBeInTheDocument();
    expect(within(dialog).getByText('2021 · Película')).toBeInTheDocument();
    expect(within(dialog).getByText('No vista · 0%')).toBeInTheDocument();
  });

  it('marca la película como vista desde el botón principal', async () => {
    const user = userEvent.setup();
    const { onSetAllWatched, dialog } = renderDrawer({ item: MOVIE });

    await user.click(within(dialog).getByRole('button', { name: 'Marcar como vista' }));

    await waitFor(() => {
      expect(onSetAllWatched).toHaveBeenCalledWith(true);
    });
  });

  it('desmarca una película ya vista', async () => {
    const user = userEvent.setup();
    const watched = makeMediaItem({ ...MOVIE, progress: makeProgress({ 1: [1] }) });
    const { onSetAllWatched, dialog } = renderDrawer({ item: watched });

    expect(within(dialog).getByText('Vista · 100%')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Desmarcar como vista' }));

    await waitFor(() => {
      expect(onSetAllWatched).toHaveBeenCalledWith(false);
    });
  });
});

describe('MediaDetailDrawer', () => {
  it('muestra el resumen y despliega la primera temporada', () => {
    const { dialog } = renderDrawer();

    expect(within(dialog).getByRole('heading', { name: 'Frieren' })).toBeInTheDocument();
    expect(within(dialog).getByText('1 / 6 caps · 17%')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Temporada 1' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(within(dialog).getByRole('button', { name: 'Temporada 2' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('tilda y destilda capítulos', async () => {
    const user = userEvent.setup();
    const { onToggleEpisode, dialog } = renderDrawer();

    await user.click(within(dialog).getByRole('button', { name: 'Capítulo 2 de Temporada 1' }));

    await waitFor(() => {
      expect(onToggleEpisode).toHaveBeenCalledWith(1, 2);
    });
  });

  it('permite expandir otra temporada y ver sus capítulos', async () => {
    const user = userEvent.setup();
    const { dialog } = renderDrawer();

    await user.click(within(dialog).getByRole('button', { name: 'Temporada 2' }));

    expect(
      await within(dialog).findByRole('button', { name: 'Capítulo 1 de Temporada 2' }),
    ).toBeInTheDocument();
  });

  it('marca y desmarca una temporada completa', async () => {
    const user = userEvent.setup();
    const { onSetSeasonWatched, dialog } = renderDrawer();

    await user.click(within(dialog).getByRole('button', { name: 'Marcar temporada vista' }));

    await waitFor(() => {
      expect(onSetSeasonWatched).toHaveBeenCalledWith(1, true);
    });
  });

  it('muestra "Desmarcar temporada" cuando ya está completa', () => {
    const { dialog } = renderDrawer({
      item: makeMediaItem({
        title: 'Frieren',
        seasons: [makeSeason(1, 2), makeSeason(2, 1)],
        progress: makeProgress({ 1: [1, 2], 2: [1] }),
      }),
    });

    expect(
      within(dialog).getByRole('button', { name: 'Desmarcar temporada' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Desmarcar serie completa' }),
    ).toBeInTheDocument();
  });

  it('marca toda la serie como vista', async () => {
    const user = userEvent.setup();
    const { onSetAllWatched, dialog } = renderDrawer();

    await user.click(within(dialog).getByRole('button', { name: 'Marcar serie completa' }));

    await waitFor(() => {
      expect(onSetAllWatched).toHaveBeenCalledWith(true);
    });
  });

  it('mueve el título a otra carpeta', async () => {
    const user = userEvent.setup();
    const { onMove, dialog } = renderDrawer();

    await user.selectOptions(within(dialog).getByLabelText('Mover a carpeta'), FOLDER.id);

    await waitFor(() => {
      expect(onMove).toHaveBeenCalledWith(FOLDER.id);
    });
  });

  it('vuelve a "Sin carpeta"', async () => {
    const user = userEvent.setup();
    const { onMove, dialog } = renderDrawer({
      item: makeMediaItem({ ...ITEM, folderId: FOLDER.id }),
    });

    await user.selectOptions(within(dialog).getByLabelText('Mover a carpeta'), '');

    await waitFor(() => {
      expect(onMove).toHaveBeenCalledWith(null);
    });
  });

  it('elimina el título después de confirmar', async () => {
    const user = userEvent.setup();
    const { onRemove, onClose, dialog } = renderDrawer();

    await user.click(within(dialog).getByRole('button', { name: 'Eliminar de mi lista' }));
    expect(within(dialog).getByText(/¿Eliminar “Frieren” y todo su progreso\?/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Sí, eliminar' }));

    await waitFor(() => {
      expect(onRemove).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('cancela la eliminación sin tocar el título', async () => {
    const user = userEvent.setup();
    const { onRemove, dialog } = renderDrawer();

    await user.click(within(dialog).getByRole('button', { name: 'Eliminar de mi lista' }));
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(onRemove).not.toHaveBeenCalled();
    expect(within(dialog).queryByRole('button', { name: 'Sí, eliminar' })).not.toBeInTheDocument();
  });

  it('avisa si una acción falla', async () => {
    const user = userEvent.setup();
    const { dialog } = renderDrawer({
      handlers: {
        onToggleEpisode: vi.fn().mockRejectedValue(new Error('boom')),
      },
    });

    await user.click(within(dialog).getByRole('button', { name: 'Capítulo 3 de Temporada 1' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No pudimos guardar el cambio. Intentá de nuevo.',
    );
  });
});
