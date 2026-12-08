import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createLocalAuthService } from './services/auth';
import { createLocalMediaRepository } from './services/media';
import type { MediaRepository } from './services/media';
import { makeMediaDraft, makeSearchResult } from './test/factories';
import { createMockSearchService } from './test/searchService';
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

let repository: MediaRepository;

beforeEach(() => {
  repository = createLocalMediaRepository();
});

function renderApp() {
  return render(
    <App
      authService={createLocalAuthService()}
      mediaRepository={repository}
      searchService={createMockSearchService({
        search: vi.fn().mockResolvedValue([SEARCH_RESULT]),
        getDetails: vi.fn().mockResolvedValue(MEDIA_DRAFT),
      })}
    />,
  );
}

type User = ReturnType<typeof userEvent.setup>;

async function register(user: User, account: { username: string; email: string }) {
  await user.click(await screen.findByRole('tab', { name: 'Crear cuenta' }));
  await user.type(await screen.findByLabelText('Nombre de usuario'), account.username);
  await user.type(screen.getByLabelText('Email'), account.email);
  await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
  await user.type(screen.getByLabelText('Confirmar contraseña'), 'secreta123');
  await user.click(screen.getByRole('button', { name: 'Registrarme' }));

  await screen.findByText('Tu lista está vacía');
}

async function login(user: User, email: string) {
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
  await user.click(screen.getByRole('button', { name: 'Ingresar' }));

  await screen.findByRole('button', { name: 'Agregar título' });
}

async function logout(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
  await screen.findByRole('heading', { name: 'Iniciar sesión' });
}

describe('App · integración', () => {
  it('registra, guarda títulos con progreso y aísla los datos entre usuarios', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();

    // Registro del primer usuario.
    await register(user, { username: 'nikolas', email: 'nikolas@example.com' });
    expect(screen.getByText('nikolas')).toBeInTheDocument();

    // Crea una carpeta.
    await user.click(screen.getByRole('button', { name: 'Nueva carpeta' }));
    await user.type(screen.getByLabelText('Nombre de la carpeta'), 'Animes 2026');
    await user.click(screen.getByRole('button', { name: 'Crear carpeta' }));
    expect(await screen.findByRole('button', { name: 'Animes 2026' })).toBeInTheDocument();

    // Busca en AniList y agrega el título a la carpeta.
    await user.click(screen.getByRole('button', { name: 'Agregar título' }));
    const searchDialog = screen.getByRole('dialog', { name: 'Buscar y agregar' });
    await user.type(within(searchDialog).getByLabelText('Buscar series, animes o películas'), 'frieren');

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

    // Cierra sesión y registra a un segundo usuario: no debe ver nada del primero.
    await logout(user);
    await register(user, { username: 'otro', email: 'otro@example.com' });

    expect(screen.getByText('Tu lista está vacía')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Frieren' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Animes 2026' })).not.toBeInTheDocument();

    // Vuelve a entrar como el primer usuario y recupera su biblioteca y progreso.
    await logout(user);
    await login(user, 'nikolas@example.com');

    expect(await screen.findByRole('button', { name: 'Abrir Frieren' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Animes 2026' })).toBeInTheDocument();
    expect(screen.getByText('1/4')).toBeInTheDocument();

    // Y el progreso sigue intacto al abrir el detalle.
    await user.click(screen.getByRole('button', { name: 'Abrir Frieren' }));
    expect(
      await within(screen.getByRole('dialog', { name: 'Frieren' })).findByText('1 / 4 caps · 25%'),
    ).toBeInTheDocument();
  });
});
