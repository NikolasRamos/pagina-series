import { beforeEach, describe, expect, it } from 'vitest';

import { createLocalAuthService } from './localAuthService';
import { AuthError, type AuthService } from './types';
import { storageKey } from '../../lib/storage';

function loginInput(email = 'nikolas@example.com', password = 'secreta123') {
  return { email, password };
}

function registerInput(overrides: Partial<Parameters<AuthService['register']>[0]> = {}) {
  return {
    email: 'nikolas@example.com',
    username: 'nikolas',
    password: 'secreta123',
    ...overrides,
  };
}

async function expectAuthError(
  promise: Promise<unknown>,
  code: AuthError['code'],
): Promise<void> {
  await expect(promise).rejects.toMatchObject({ code });
}

describe('localAuthService', () => {
  let auth: AuthService;

  beforeEach(() => {
    auth = createLocalAuthService();
  });

  it('arranca sin sesión activa', async () => {
    await expect(auth.getSession()).resolves.toBeNull();
  });

  it('registra un usuario y deja la sesión activa', async () => {
    const session = await auth.register(registerInput());

    expect(session.user.email).toBe('nikolas@example.com');
    expect(session.user.username).toBe('nikolas');
    expect(session.user.id).toBeTruthy();
    await expect(auth.getSession()).resolves.toMatchObject({ user: { id: session.user.id } });
  });

  it('normaliza email y usuario (trim + email en minúsculas)', async () => {
    const session = await auth.register(
      registerInput({ email: '  NIKOLAS@Example.COM ', username: '  nikolas  ' }),
    );

    expect(session.user.email).toBe('nikolas@example.com');
    expect(session.user.username).toBe('nikolas');
  });

  it('no persiste la contraseña en texto plano', async () => {
    await auth.register(registerInput({ password: 'super-secreta-123' }));

    const dumped = Object.keys(localStorage)
      .map((key) => localStorage.getItem(key))
      .join('|');

    expect(dumped).not.toContain('super-secreta-123');
  });

  it('rechaza un email ya registrado sin distinguir mayúsculas', async () => {
    await auth.register(registerInput());

    await expectAuthError(
      auth.register(registerInput({ email: 'NIKOLAS@example.com', username: 'otro' })),
      'EMAIL_TAKEN',
    );
  });

  it('rechaza un nombre de usuario ya registrado sin distinguir mayúsculas', async () => {
    await auth.register(registerInput());

    await expectAuthError(
      auth.register(registerInput({ email: 'otro@example.com', username: 'NIKOLAS' })),
      'USERNAME_TAKEN',
    );
  });

  it('rechaza contraseñas débiles', async () => {
    await expectAuthError(auth.register(registerInput({ password: '123' })), 'WEAK_PASSWORD');
  });

  it('cierra sesión y la elimina de la persistencia', async () => {
    await auth.register(registerInput());

    await auth.logout();

    await expect(auth.getSession()).resolves.toBeNull();
    await expect(createLocalAuthService().getSession()).resolves.toBeNull();
  });

  it('mantiene la sesión entre instancias (recarga de página)', async () => {
    const { user } = await auth.register(registerInput());

    const reloaded = createLocalAuthService();

    await expect(reloaded.getSession()).resolves.toMatchObject({ user: { id: user.id } });
  });

  it('restaura la sesión y permite iniciar sesión de nuevo tras logout', async () => {
    await auth.register(registerInput());
    await auth.logout();

    const session = await auth.login(loginInput());

    expect(session.user.email).toBe('nikolas@example.com');
  });

  it('acepta el login con email en otra capitalización', async () => {
    await auth.register(registerInput());

    const session = await auth.login(loginInput('NIKOLAS@EXAMPLE.COM'));

    expect(session.user.username).toBe('nikolas');
  });

  it('rechaza credenciales inválidas', async () => {
    await auth.register(registerInput());

    await expectAuthError(auth.login(loginInput('nikolas@example.com', 'incorrecta')), 'INVALID_CREDENTIALS');
    await expectAuthError(auth.login(loginInput('nadie@example.com', 'secreta123')), 'INVALID_CREDENTIALS');
  });

  it('ignora una sesión corrupta o de un usuario inexistente', async () => {
    localStorage.setItem(storageKey('auth', 'session'), JSON.stringify({ userId: 'user_fantasma' }));

    await expect(auth.getSession()).resolves.toBeNull();
  });

  it('permite registrar varios usuarios con datos aislados', async () => {
    const first = await auth.register(registerInput());
    await auth.logout();
    const second = await auth.register(
      registerInput({ email: 'otro@example.com', username: 'otro' }),
    );

    expect(second.user.id).not.toBe(first.user.id);
    expect(second.user.email).toBe('otro@example.com');
  });
});
