import { describe, expect, it } from 'vitest';

import {
  hasErrors,
  validateEmail,
  validateLogin,
  validatePassword,
  validateRegister,
  validateUsername,
} from '../lib/validation';

describe('validateEmail', () => {
  it('acepta emails válidos', () => {
    expect(validateEmail('nikolas@example.com')).toBeNull();
  });

  it('rechaza vacío o inválido', () => {
    expect(validateEmail('')).not.toBeNull();
    expect(validateEmail('no-es-email')).not.toBeNull();
    expect(validateEmail('a@b')).not.toBeNull();
  });

  it('ignora espacios alrededor', () => {
    expect(validateEmail('  nikolas@example.com  ')).toBeNull();
  });
});

describe('validateUsername', () => {
  it('acepta un usuario válido', () => {
    expect(validateUsername('nikolas_95')).toBeNull();
  });

  it('rechaza muy corto, muy largo o con caracteres inválidos', () => {
    expect(validateUsername('ab')).not.toBeNull();
    expect(validateUsername('a'.repeat(21))).not.toBeNull();
    expect(validateUsername('nika los')).not.toBeNull();
    expect(validateUsername('nika@los')).not.toBeNull();
  });
});

describe('validatePassword', () => {
  it('acepta una contraseña de al menos 8 caracteres', () => {
    expect(validatePassword('secreta123')).toBeNull();
  });

  it('rechaza contraseñas cortas', () => {
    expect(validatePassword('corta')).not.toBeNull();
  });
});

describe('validateLogin', () => {
  it('no devuelve errores con datos válidos', () => {
    const errors = validateLogin({ email: 'nikolas@example.com', password: 'secreta123' });

    expect(hasErrors(errors)).toBe(false);
  });

  it('devuelve errores por campo', () => {
    const errors = validateLogin({ email: '', password: '' });

    expect(errors.email).toBeTruthy();
    expect(errors.password).toBeTruthy();
    expect(hasErrors(errors)).toBe(true);
  });
});

describe('validateRegister', () => {
  it('no devuelve errores con datos válidos', () => {
    const errors = validateRegister({
      email: 'nikolas@example.com',
      username: 'nikolas',
      password: 'secreta123',
      confirmPassword: 'secreta123',
    });

    expect(hasErrors(errors)).toBe(false);
  });

  it('exige que las contraseñas coincidan', () => {
    const errors = validateRegister({
      email: 'nikolas@example.com',
      username: 'nikolas',
      password: 'secreta123',
      confirmPassword: 'otra123456',
    });

    expect(errors.confirmPassword).toBeTruthy();
  });

  it('valida todos los campos a la vez', () => {
    const errors = validateRegister({
      email: 'mal',
      username: 'x',
      password: '1',
      confirmPassword: '2',
    });

    expect(errors.email).toBeTruthy();
    expect(errors.username).toBeTruthy();
    expect(errors.password).toBeTruthy();
    expect(errors.confirmPassword).toBeTruthy();
  });
});
