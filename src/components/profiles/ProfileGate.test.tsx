import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { makeProfile } from '../../test/factories';
import { ProfileGate } from './ProfileGate';

describe('ProfileGate', () => {
  it('pide crear el primer perfil cuando no hay ninguno', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(makeProfile());

    render(<ProfileGate profiles={[]} onCreate={onCreate} onSelect={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Creá tu perfil' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nombre del perfil'), '  Nikolas  ');
    await user.click(screen.getByRole('button', { name: 'Crear perfil' }));

    expect(onCreate).toHaveBeenCalledWith('  Nikolas  ');
  });

  it('permite elegir un perfil existente', async () => {
    const user = userEvent.setup();
    const profiles = [makeProfile({ id: 'perfil-a', name: 'Nikolas' })];
    const onSelect = vi.fn().mockResolvedValue(undefined);

    render(<ProfileGate profiles={profiles} onCreate={vi.fn()} onSelect={onSelect} />);

    expect(screen.getByRole('heading', { name: 'Elegí tu perfil' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Entrar como Nikolas' }));

    expect(onSelect).toHaveBeenCalledWith('perfil-a');
  });

  it('muestra el error del servicio al crear un perfil', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockRejectedValue(new Error('Ya existe un perfil con ese nombre.'));

    render(<ProfileGate profiles={[]} onCreate={onCreate} onSelect={vi.fn()} />);

    await user.type(screen.getByLabelText('Nombre del perfil'), 'Nikolas');
    await user.click(screen.getByRole('button', { name: 'Crear perfil' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un perfil con ese nombre.',
    );
  });
});
