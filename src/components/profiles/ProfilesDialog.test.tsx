import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfilesProvider, useProfiles } from '../../context/ProfilesContext';
import type { AppServices } from '../../services';
import type { BackupService, BackupSummary } from '../../services/backup';
import { makeMediaDraft, makeSeason } from '../../test/factories';
import { createTestServices } from '../../test/services';
import { ProfilesDialog } from './ProfilesDialog';

let services: AppServices;

beforeEach(async () => {
  const created = await createTestServices({
    now: () => '2026-01-01T00:00:00.000Z',
  });
  services = created.services;
});

interface HarnessProps {
  backup: BackupService;
  onDownload?: (filename: string, contents: string) => void;
  onImported?: (summary: BackupSummary) => void | Promise<void>;
}

function Harness({ backup, onDownload, onImported }: HarnessProps) {
  const {
    profiles,
    activeProfile,
    createProfile,
    selectProfile,
    renameProfile,
    deleteProfile,
    reload,
  } = useProfiles();
  const [open, setOpen] = useState(true);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir perfiles
      </button>
      <ProfilesDialog
        open={open}
        onClose={() => setOpen(false)}
        profiles={profiles}
        activeProfileId={activeProfile?.id ?? null}
        backup={backup}
        onCreate={createProfile}
        onSelect={selectProfile}
        onRename={renameProfile}
        onDelete={deleteProfile}
        onDownload={onDownload}
        onImported={async (summary) => {
          await reload();
          await onImported?.(summary);
        }}
      />
    </>
  );
}

function renderDialog(props: HarnessProps) {
  render(
    <ProfilesProvider service={services.profiles}>
      <Harness {...props} />
    </ProfilesProvider>,
  );
}

async function waitForDialog() {
  return screen.findByRole('dialog', { name: 'Perfiles y backup' });
}

async function seedSourceBackup(): Promise<{ raw: string; profileId: string }> {
  const source = await createTestServices({ now: () => '2026-01-01T00:00:00.000Z' });
  const profile = await source.services.profiles.createProfile({ name: 'Nikolas' });
  const folder = await source.services.media.createFolder(profile.id, { name: 'Animes' });
  const item = await source.services.media.addMedia(profile.id, {
    ...makeMediaDraft({ title: 'Frieren', type: 'anime', seasons: [makeSeason(1, 3)] }),
    folderId: folder.id,
  });
  await source.services.media.toggleEpisode(profile.id, item.id, 1, 1);

  return { raw: await source.services.backup.exportBackup(), profileId: profile.id };
}

describe('ProfilesDialog', () => {
  it('crea un perfil y lo deja activo', async () => {
    await services.profiles.createProfile({ name: 'Nikolas' });
    const user = userEvent.setup();
    renderDialog({ backup: services.backup });

    const dialog = await waitForDialog();
    await user.type(within(dialog).getByLabelText('Nombre del perfil'), 'Ana');
    await user.click(within(dialog).getByRole('button', { name: 'Crear perfil' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Perfiles y backup' })).not.toBeInTheDocument();
    });

    const profiles = await services.profiles.listProfiles();
    expect(profiles.map((profile) => profile.name)).toEqual(['Nikolas', 'Ana']);
    await expect(services.profiles.getActiveProfile()).resolves.toMatchObject({ name: 'Ana' });
  });

  it('cambia de perfil activo', async () => {
    await services.profiles.createProfile({ name: 'Nikolas' });
    await services.profiles.createProfile({ name: 'Ana' });
    const user = userEvent.setup();
    renderDialog({ backup: services.backup });

    const dialog = await waitForDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Entrar como Nikolas' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Perfiles y backup' })).not.toBeInTheDocument();
    });

    await expect(services.profiles.getActiveProfile()).resolves.toMatchObject({ name: 'Nikolas' });
  });

  it('renombra un perfil', async () => {
    await services.profiles.createProfile({ name: 'Nikolas' });
    const user = userEvent.setup();
    renderDialog({ backup: services.backup });

    const dialog = await waitForDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Renombrar Nikolas' }));
    const input = within(dialog).getByLabelText('Nuevo nombre para Nikolas');
    await user.clear(input);
    await user.type(input, 'Niko');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar nombre' }));

    expect(await within(dialog).findByText('Niko')).toBeInTheDocument();
    await expect(services.profiles.listProfiles()).resolves.toMatchObject([{ name: 'Niko' }]);
  });

  it('elimina un perfil y su contenido con confirmación', async () => {
    await services.profiles.createProfile({ name: 'Nikolas' });
    const ana = await services.profiles.createProfile({ name: 'Ana' });
    await services.media.addMedia(ana.id, makeMediaDraft({ title: 'Dune', type: 'movie' }));
    const user = userEvent.setup();
    renderDialog({ backup: services.backup });

    const dialog = await waitForDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar Ana' }));
    expect(within(dialog).getByText(/Esta acción no se puede deshacer/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar perfil' }));

    await waitFor(async () => {
      await expect(services.profiles.listProfiles()).resolves.toMatchObject([{ name: 'Nikolas' }]);
    });
    await expect(services.media.listMedia(ana.id)).resolves.toEqual([]);
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Ana');
  });

  it('exporta el backup con todos los datos', async () => {
    await services.profiles.createProfile({ name: 'Nikolas' });
    const onDownload = vi.fn();
    const user = userEvent.setup();
    renderDialog({ backup: services.backup, onDownload });

    const dialog = await waitForDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Exportar backup' }));

    await waitFor(() => {
      expect(onDownload).toHaveBeenCalledTimes(1);
    });

    const [
      filename,
      contents,
    ] = onDownload.mock.calls[0] as [string, string];
    expect(filename).toMatch(/^serielog-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(contents)).toMatchObject({
      app: 'serielog',
      version: 1,
      profiles: [{ name: 'Nikolas' }],
    });
  });

  it('importa un backup válido y reemplaza todos los datos', async () => {
    const { raw, profileId } = await seedSourceBackup();
    await services.profiles.createProfile({ name: 'Viejo' });
    const onImported = vi.fn();
    const user = userEvent.setup();
    renderDialog({ backup: services.backup, onImported });

    const dialog = await waitForDialog();
    await user.upload(
      within(dialog).getByLabelText('Archivo de backup'),
      new File([raw], 'backup.json', { type: 'application/json' }),
    );

    expect(await within(dialog).findByText('backup.json')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Sí, importar' }));

    await waitFor(() => {
      expect(onImported).toHaveBeenCalledWith({ profiles: 1, folders: 1, media: 1 });
    });

    await expect(services.profiles.listProfiles()).resolves.toMatchObject([
      { id: profileId, name: 'Nikolas' },
    ]);
    await expect(services.media.listMedia(profileId)).resolves.toMatchObject([
      { title: 'Frieren', progress: [{ seasonNumber: 1, watchedEpisodes: [1] }] },
    ]);
  });

  it('rechaza un backup inválido sin tocar los datos actuales', async () => {
    const profile = await services.profiles.createProfile({ name: 'Nikolas' });
    const user = userEvent.setup();
    renderDialog({ backup: services.backup });

    const dialog = await waitForDialog();
    await user.upload(
      within(dialog).getByLabelText('Archivo de backup'),
      new File(['no es json'], 'roto.json', { type: 'application/json' }),
    );

    await user.click(await within(dialog).findByRole('button', { name: 'Sí, importar' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('JSON válido');
    await expect(services.profiles.listProfiles()).resolves.toMatchObject([{ id: profile.id }]);
  });
});
