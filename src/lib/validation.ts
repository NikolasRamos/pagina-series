export interface FieldErrors {
  email?: string;
  username?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,20}$/;
const MIN_PASSWORD_LENGTH = 8;

export function validateEmail(value: string): string | null {
  const email = value.trim();

  if (email.length === 0) {
    return 'El email es obligatorio.';
  }

  if (!EMAIL_PATTERN.test(email)) {
    return 'Ingresá un email válido.';
  }

  return null;
}

export function validateUsername(value: string): string | null {
  const username = value.trim();

  if (username.length === 0) {
    return 'El usuario es obligatorio.';
  }

  if (!USERNAME_PATTERN.test(username)) {
    return 'El usuario debe tener entre 3 y 20 caracteres (letras, números, ".", "_" o "-").';
  }

  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length === 0) {
    return 'La contraseña es obligatoria.';
  }

  if (value.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }

  return null;
}

function compact(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).filter(([, value]) => typeof value === 'string' && value.length > 0),
  ) as FieldErrors;
}

export function validateLogin(input: { email: string; password: string }): FieldErrors {
  return compact({
    email: validateEmail(input.email) ?? undefined,
    password: validatePassword(input.password) ?? undefined,
  });
}

export function validateRegister(input: {
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
}): FieldErrors {
  return compact({
    email: validateEmail(input.email) ?? undefined,
    username: validateUsername(input.username) ?? undefined,
    password: validatePassword(input.password) ?? undefined,
    confirmPassword:
      input.password !== input.confirmPassword
        ? 'Las contraseñas no coinciden.'
        : input.confirmPassword.length === 0
          ? 'Repetí la contraseña.'
          : undefined,
  });
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some((value) => typeof value === 'string' && value.length > 0);
}
