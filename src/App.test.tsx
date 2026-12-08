import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppServices } from './services';
import { makeMediaDraft, makeSearchResult } from './test/factories';
import { createMockSearchService } from './test/searchService';
import { createTestServices } from './test/services';
import App from './App';

const SEARCH_RESULT = makeSearchResult({
  key: 'anilist:154587',
  source: 'anilist',
  sourceId: '154587',
  type: 'anime',
  title: 'Frieren',
  year: 2023,
});

const MEDIA_DRAFT = makeMediaDraft({
  source: 'anilist',
  sourceId: '154587',
  type: 'anime',
  title: 'Frieren',
  year: 2023,
  seasons: [{ number: 1, name: 'Temporada 1', episodeCount: 4, isSpecial: false }],
});

let services: AppServices;

beforeEach(async () => {
  const created = await createTestServices({
    now: () => '2026-01-01T00:00:00.000Z',
  });
  services = {
    ...created.services,
    search: createMockSearchService({
      search: vi.fn().mockResolvedValue([SEARCH_RESULT]),
      getDetails: vi.fn().mockResolvedValue(MEDIA_DRAFT),
    }),
  };
});

function renderApp() {
  return render(<App services={services} />);
}

type User = ReturnType<typeof userEvent.setup>;

async function createProfile(user: User, name: string) {
  await user.type(await screen.findByLabelText('Nombre del perfil'), name);
  await user.click(screen.getByRole('button', { name: 'Crear perfil' }));
  await screen.findByRole('button', { name: 'Agregar título' });
}

async function openProfiles(user: User, activeName: string) {
  await user.click(
    screen.getByRole('button', { name: `Perfiles, activo: ${activeName}` }),
  );

  return screen.getByRole('dialog', { name: 'Perfiles y backup' });
}

describe('App · integración', () => {
  it('crea perfiles locales, guarda progreso y aísla los datos entre perfiles', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Creá tu perfil' })).toBeInTheDocument();

    // Primer perfil local, sin email ni contraseña.
    await createProfile(user, 'Nikolas');
    expect(screen.getByText('Nikolas')).toBeInTheDocument();

    // Crea una carpeta.
    await user.click(screen.getByRole('button', { name: 'Nueva carpeta' }));
    await user.type(screen.getByLabelText('Nombre de la carpeta'), 'Animes 2026');
    await user.click(screen.getByRole('button', { name: 'Crear carpeta' }));
    expect(await screen.findByRole('button', { name: 'Animes 2026' })).toBeInTheDocument();

    // Busca en AniList y agrega el título a la carpeta.
    await user.click(screen.getByRole('button', { name: 'Agregar título' }));
    const searchDialog = screen.getByRole('dialog', { name: 'Buscar y agregar' });
    await user.type(
      within(searchDialog).getByLabelText('Buscar series, animes o películas'),
      'frieren',
    );

    const folderSelect = within(searchDialog).getByLabelText('Guardar en');
    await user.selectOptions(
      folderSelect,
      within(folderSelect).getByRole('option', { name: 'Animes 2026' }),
    );

    await user.click(await within(searchDialog).findByRole('button', { name: 'Agregar Frieren' }));
    expect(
      await within(searchDialog).findByRole('button', { name: 'Frieren agregado' }),
    ).toBeInTheDocument();

    await user.click(within(searchDialog).getByRole('button', { name: 'Cerrar' }));

    // Ve el título agregado y marca un capítulo.
    await user.click(await screen.findByRole('button', { name: 'Abrir Frieren' }));
    const drawer = screen.getByRole('dialog', { name: 'Frieren' });
    await user.click(within(drawer).getByRole('button', { name: 'Capítulo 2 de Temporada 1' }));

    expect(await within(drawer).findByText('1 / 4 caps · 25%')).toBeInTheDocument();
    await user.click(within(drawer).getByRole('button', { name: 'Cerrar detalle' }));

    expect(await screen.findByText('1/4')).toBeInTheDocument();

    // Crea un segundo perfil: no debe ver nada del primero.
    const profilesDialog = await openProfiles(user, 'Nikolas');
    await user.type(within(profilesDialog).getByLabelText('Nombre del perfil'), 'Otro');
    await user.click(within(profilesDialog).getByRole('button', { name: 'Crear perfil' }));

    expect(await screen.findByText('Tu lista está vacía')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Frieren' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Animes 2026' })).not.toBeInTheDocument();

    // Vuelve al primer perfil y recupera su biblioteca y progreso.
    const secondDialog = await openProfiles(user, 'Otro');
    await user.click(within(secondDialog).getByRole('button', { name: 'Entrar como Nikolas' }));

    expect(await screen.findByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Animes 2026' })).toBeInTheDocument();
    expect(screen.getByText('1/4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Abrir Frieren' }));
    expect(
      await within(screen.getByRole('dialog', { name: 'Frieren' })).findByText('1 / 4 caps · 25%'),
    ).toBeInTheDocument();
  });
});
