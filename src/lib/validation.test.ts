import { describe, expect, it } from 'vitest';

import {
  MAX_PROFILE_NAME_LENGTH,
  normalizeProfileName,
  validateProfileName,
} from './validation';

describe('normalizeProfileName', () => {
  it('recorta extremos y colapsa espacios internos', () => {
    expect(normalizeProfileName('  Nikolas   Ramos  ')).toBe('Nikolas Ramos');
  });
});

describe('validateProfileName', () => {
  it('acepta un nombre válido', () => {
    expect(validateProfileName('Nikolas')).toBeNull();
  });

  it('rechaza nombres vacíos o sólo espacios', () => {
    expect(validateProfileName('')).toBe('El nombre es obligatorio.');
    expect(validateProfileName('   ')).toBe('El nombre es obligatorio.');
  });

  it('rechaza nombres demasiado largos', () => {
    expect(validateProfileName('a'.repeat(MAX_PROFILE_NAME_LENGTH + 1))).toBe(
      `El nombre no puede superar los ${MAX_PROFILE_NAME_LENGTH} caracteres.`,
    );
  });

  it('acepta exactamente el máximo permitido', () => {
    expect(validateProfileName('a'.repeat(MAX_PROFILE_NAME_LENGTH))).toBeNull();
  });
});
