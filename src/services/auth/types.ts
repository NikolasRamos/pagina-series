import type { RegisterInput, User, UserCredentials } from '../../types';

export interface Session {
  user: User;
}

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_TAKEN'
  | 'USERNAME_TAKEN'
  | 'WEAK_PASSWORD'
  | 'UNKNOWN';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export interface AuthService {
  getSession(): Promise<Session | null>;
  register(input: RegisterInput): Promise<Session>;
  login(input: UserCredentials): Promise<Session>;
  logout(): Promise<void>;
}
