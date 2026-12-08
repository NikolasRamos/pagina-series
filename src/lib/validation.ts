export const MAX_PROFILE_NAME_LENGTH = 40;

/** Colapsa espacios y recorta extremos; usable antes de validar o guardar. */
export function normalizeProfileName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateProfileName(value: string): string | null {
  const name = normalizeProfileName(value);

  if (name.length === 0) {
    return 'El nombre es obligatorio.';
  }

  if (name.length > MAX_PROFILE_NAME_LENGTH) {
    return `El nombre no puede superar los ${MAX_PROFILE_NAME_LENGTH} caracteres.`;
  }

  return null;
}
