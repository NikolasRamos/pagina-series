import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthError, type AuthService } from '../../services/auth';
import { AuthProvider, useAuth } from '../../context/AuthContext';
import { makeUser } from '../../test/factories';
import { AuthScreen } from './AuthScreen';

const USER = makeUser({ email: 'nikolas@example.com', username: 'nikolas' });

function createMockAuthService(overrides: Partial<AuthService> = {}): AuthService {
  return {
    getSession: vi.fn().mockResolvedValue(null),
    login: vi.fn().mockResolvedValue({ user: USER }),
    register: vi.fn().mockResolvedValue({ user: USER }),
    logout: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function SessionProbe() {
  const { session } = useAuth();

  return session ? <p>Hola {session.user.username}</p> : null;
}

function renderAuthScreen(service: AuthService) {
  return render(
    <AuthProvider authService={service}>
      <AuthScreen />
      <SessionProbe />
    </AuthProvider>,
  );
}

describe('AuthScreen', () => {
  it('muestra el login por defecto', async () => {
    renderAuthScreen(createMockAuthService());

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeInTheDocument();
  });

  it('valida campos vacíos sin llamar al servicio', async () => {
    const user = userEvent.setup();
    const service = createMockAuthService();
    renderAuthScreen(service);

    await user.click(await screen.findByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByText('El email es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
    expect(service.login).not.toHaveBeenCalled();
  });

  it('permite iniciar sesión con credenciales válidas', async () => {
    const user = userEvent.setup();
    const service = createMockAuthService();
    renderAuthScreen(service);

    await user.type(await screen.findByLabelText('Email'), 'nikolas@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByText('Hola nikolas')).toBeInTheDocument();
    expect(service.login).toHaveBeenCalledWith({
      email: 'nikolas@example.com',
      password: 'secreta123',
    });
  });

  it('muestra un error cuando las credenciales son inválidas', async () => {
    const user = userEvent.setup();
    const service = createMockAuthService({
      login: vi
        .fn()
        .mockRejectedValue(new AuthError('INVALID_CREDENTIALS', 'Email o contraseña incorrectos.')),
    });
    renderAuthScreen(service);

    await user.type(await screen.findByLabelText('Email'), 'nikolas@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email o contraseña incorrectos.');
    expect(screen.queryByText('Hola nikolas')).not.toBeInTheDocument();
  });

  it('cambia al formulario de registro y valida que las contraseñas coincidan', async () => {
    const user = userEvent.setup();
    const service = createMockAuthService();
    renderAuthScreen(service);

    await user.click(await screen.findByRole('tab', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('heading', { name: 'Creá tu cuenta' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nombre de usuario'), 'nikolas');
    await user.type(screen.getByLabelText('Email'), 'nikolas@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'distinta123');
    await user.click(screen.getByRole('button', { name: 'Registrarme' }));

    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument();
    expect(service.register).not.toHaveBeenCalled();
  });

  it('registra un usuario nuevo', async () => {
    const user = userEvent.setup();
    const service = createMockAuthService();
    renderAuthScreen(service);

    await user.click(await screen.findByRole('tab', { name: 'Crear cuenta' }));
    await user.type(await screen.findByLabelText('Nombre de usuario'), 'nikolas');
    await user.type(screen.getByLabelText('Email'), 'nikolas@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'secreta123');
    await user.click(screen.getByRole('button', { name: 'Registrarme' }));

    expect(await screen.findByText('Hola nikolas')).toBeInTheDocument();
    expect(service.register).toHaveBeenCalledWith({
      email: 'nikolas@example.com',
      username: 'nikolas',
      password: 'secreta123',
    });
  });

  it('informa cuando el email ya está registrado', async () => {
    const user = userEvent.setup();
    const service = createMockAuthService({
      register: vi
        .fn()
        .mockRejectedValue(new AuthError('EMAIL_TAKEN', 'Ya existe una cuenta con ese email.')),
    });
    renderAuthScreen(service);

    await user.click(await screen.findByRole('tab', { name: 'Crear cuenta' }));
    await user.type(await screen.findByLabelText('Nombre de usuario'), 'nikolas');
    await user.type(screen.getByLabelText('Email'), 'nikolas@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreta123');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'secreta123');
    await user.click(screen.getByRole('button', { name: 'Registrarme' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe una cuenta con ese email.',
    );
  });
});
