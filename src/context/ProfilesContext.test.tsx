import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProfileService } from '../services/profiles';
import { createTestServices } from '../test/services';
import { ProfilesProvider, useProfiles } from './ProfilesContext';

let profiles: ProfileService;

beforeEach(async () => {
  const created = await createTestServices({
    now: () => '2026-01-01T00:00:00.000Z',
  });
  profiles = created.services.profiles;
});

function wrapperFor(service: ProfileService) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <ProfilesProvider service={service}>{children}</ProfilesProvider>;
  };
}

async function renderProfiles(service: ProfileService = profiles) {
  const view = renderHook(() => useProfiles(), { wrapper: wrapperFor(service) });

  await waitFor(() => {
    expect(view.result.current.status).toBe('ready');
  });

  return view;
}

describe('ProfilesProvider', () => {
  it('arranca sin perfiles ni perfil activo', async () => {
    const { result } = await renderProfiles();

    expect(result.current.profiles).toEqual([]);
    expect(result.current.activeProfile).toBeNull();
    expect(result.current.loadError).toBeNull();
  });

  it('crea un perfil y lo deja activo', async () => {
    const { result } = await renderProfiles();

    await act(async () => {
      await result.current.createProfile('Nikolas');
    });

    expect(result.current.profiles).toMatchObject([{ name: 'Nikolas' }]);
    expect(result.current.activeProfile).toMatchObject({ name: 'Nikolas' });
  });

  it('permite cambiar de perfil activo', async () => {
    const { result } = await renderProfiles();
    let firstId = '';

    await act(async () => {
      firstId = (await result.current.createProfile('Nikolas')).id;
      await result.current.createProfile('Ana');
    });

    expect(result.current.activeProfile).toMatchObject({ name: 'Ana' });

    await act(async () => {
      await result.current.selectProfile(firstId);
    });

    expect(result.current.activeProfile).toMatchObject({ id: firstId, name: 'Nikolas' });
  });

  it('renombra un perfil y actualiza la lista', async () => {
    const { result } = await renderProfiles();
    let profileId = '';

    await act(async () => {
      profileId = (await result.current.createProfile('Nikolas')).id;
    });

    await act(async () => {
      await result.current.renameProfile(profileId, 'Niko');
    });

    expect(result.current.profiles).toMatchObject([{ id: profileId, name: 'Niko' }]);
    expect(result.current.activeProfile).toMatchObject({ name: 'Niko' });
  });

  it('al borrar el perfil activo recarga y pasa al primero que queda', async () => {
    const { result } = await renderProfiles();
    let firstId = '';
    let secondId = '';

    await act(async () => {
      firstId = (await result.current.createProfile('Nikolas')).id;
      secondId = (await result.current.createProfile('Ana')).id;
    });

    await act(async () => {
      await result.current.deleteProfile(secondId);
    });

    expect(result.current.profiles).toMatchObject([{ id: firstId, name: 'Nikolas' }]);
    expect(result.current.activeProfile).toMatchObject({ id: firstId });
  });

  it('expone un error de carga si el servicio falla', async () => {
    const failing: ProfileService = {
      ...profiles,
      listProfiles: vi.fn().mockRejectedValue(new Error('boom')),
    };

    const { result } = await renderProfiles(failing);

    expect(result.current.loadError).toBe('No pudimos cargar los perfiles.');
    expect(result.current.profiles).toEqual([]);
  });
});

describe('useProfiles', () => {
  it('falla si se usa fuera del provider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useProfiles())).toThrow(
      'useProfiles debe usarse dentro de <ProfilesProvider>.',
    );

    consoleError.mockRestore();
  });
});
