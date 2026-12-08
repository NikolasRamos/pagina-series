import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MediaRepository } from '../services/media';
import { makeMediaDraft, makeSeason } from '../test/factories';
import { createTestServices } from '../test/services';
import { LibraryProvider, useLibrary } from './LibraryContext';

let repository: MediaRepository;
let userId: string;

beforeEach(async () => {
  const created = await createTestServices({
    now: () => '2026-01-01T00:00:00.000Z',
  });
  repository = created.services.media;
  userId = (await created.services.profiles.createProfile({ name: 'Nikolas' })).id;
});

function createWrapper(repo: MediaRepository = repository) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <LibraryProvider userId={userId} repository={repo}>
        {children}
      </LibraryProvider>
    );
  };
}

async function renderLibrary(repo: MediaRepository = repository) {
  const view = renderHook(() => useLibrary(), { wrapper: createWrapper(repo) });

  await waitFor(() => {
    expect(view.result.current.loading).toBe(false);
  });

  return view;
}

describe('LibraryProvider', () => {
  it('carga carpetas y títulos del perfil', async () => {
    await repository.createFolder(userId, { name: 'Animes' });
    await repository.addMedia(userId, makeMediaDraft({ title: 'Frieren' }));

    const { result } = await renderLibrary();

    expect(result.current.folders).toHaveLength(1);
    expect(result.current.media).toMatchObject([{ title: 'Frieren' }]);
    expect(result.current.loadError).toBeNull();
  });

  it('crea una carpeta y actualiza el estado', async () => {
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.createFolder('Series 2026');
    });

    expect(result.current.folders).toMatchObject([{ name: 'Series 2026' }]);
  });

  it('agrega un título y actualiza el estado', async () => {
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.addMedia(makeMediaDraft({ title: 'Dark', type: 'serie' }));
    });

    expect(result.current.media).toMatchObject([{ title: 'Dark', type: 'serie' }]);
  });

  it('alterna un capítulo sin recargar todo', async () => {
    const item = await repository.addMedia(
      userId,
      makeMediaDraft({ seasons: [makeSeason(1, 3)] }),
    );
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.toggleEpisode(item.id, 1, 2);
    });

    expect(result.current.media[0]?.progress).toEqual([
      { seasonNumber: 1, watchedEpisodes: [2] },
    ]);
  });

  it('marca y desmarca la serie completa', async () => {
    const item = await repository.addMedia(
      userId,
      makeMediaDraft({ seasons: [makeSeason(1, 2)] }),
    );
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.setAllWatched(item.id, true);
    });
    expect(result.current.media[0]?.progress).toEqual([
      { seasonNumber: 1, watchedEpisodes: [1, 2] },
    ]);

    await act(async () => {
      await result.current.setAllWatched(item.id, false);
    });
    expect(result.current.media[0]?.progress).toEqual([]);
  });

  it('mueve un título de carpeta y actualiza el estado', async () => {
    const folder = await repository.createFolder(userId, { name: 'Terminadas' });
    const item = await repository.addMedia(userId, makeMediaDraft());
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.moveMedia(item.id, folder.id);
    });

    expect(result.current.media[0]?.folderId).toBe(folder.id);
  });

  it('elimina un título del estado', async () => {
    const item = await repository.addMedia(userId, makeMediaDraft());
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.removeMedia(item.id);
    });

    expect(result.current.media).toEqual([]);
  });

  it('al eliminar una carpeta deja sus títulos sin carpeta', async () => {
    const folder = await repository.createFolder(userId, { name: 'Animes' });
    await repository.addMedia(userId, { ...makeMediaDraft(), folderId: folder.id });
    const { result } = await renderLibrary();

    await act(async () => {
      await result.current.deleteFolder(folder.id);
    });

    expect(result.current.folders).toEqual([]);
    expect(result.current.media[0]?.folderId).toBeNull();
  });

  it('expone un error de carga si el repositorio falla', async () => {
    const failing: MediaRepository = {
      ...repository,
      listFolders: vi.fn().mockRejectedValue(new Error('boom')),
    };

    const { result } = await renderLibrary(failing);

    expect(result.current.loadError).toBe('No pudimos cargar tu biblioteca.');
    expect(result.current.loading).toBe(false);
  });

  it('permite reintentar la carga', async () => {
    const listFolders = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce([]);
    const flaky: MediaRepository = {
      ...repository,
      listFolders,
    };

    const { result } = await renderLibrary(flaky);

    expect(result.current.loadError).not.toBeNull();

    await act(async () => {
      await result.current.reload();
    });

    expect(result.current.loadError).toBeNull();
    expect(result.current.folders).toEqual([]);
  });

  it('propaga errores de las acciones para que la UI los muestre', async () => {
    const { result } = await renderLibrary();
    await act(async () => {
      await result.current.createFolder('Animes');
    });

    await expect(
      act(async () => {
        await result.current.createFolder('animes');
      }),
    ).rejects.toMatchObject({ code: 'DUPLICATE' });
  });
});

describe('useLibrary', () => {
  it('falla si se usa fuera del provider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useLibrary())).toThrow(
      'useLibrary debe usarse dentro de <LibraryProvider>.',
    );

    consoleError.mockRestore();
  });
});
