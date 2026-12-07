import { createId } from '../../lib/id';
import { readJson, removeKey, storageKey, writeJson } from '../../lib/storage';
import { validatePassword } from '../../lib/validation';
import type { RegisterInput, User, UserCredentials } from '../../types';
import { AuthError, type AuthService, type Session } from './types';

interface StoredUser extends User {
  passwordHash: string;
}

interface StoredSession {
  userId: string;
}

const USERS_KEY = storageKey('auth', 'users');
const SESSION_KEY = storageKey('auth', 'session');

/**
 * Hash de demostración: FNV-1a con sal. Un backend real (Supabase) debe
 * hashear del lado del servidor con bcrypt/argon2. Acá solo evitamos guardar
 * la contraseña en texto plano en localStorage.
 */
function hashPassword(password: string, salt: string): string {
  const input = `${salt}:${password}:serielog`;
  let hash = 0x811c9dc5;

  for (let round = 0; round < 3; round += 1) {
    for (let index = 0; index < input.length; index += 1) {
      hash ^= input.charCodeAt(index) + round * 31;
      hash = Math.imul(hash, 0x01000193);
    }
  }

  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeUsername(username: string): string {
  return username.trim();
}

function toUser(record: StoredUser): User {
  const { passwordHash: _passwordHash, ...user } = record;
  return user;
}

function readUsers(): StoredUser[] {
  return readJson<StoredUser[]>(USERS_KEY, []);
}

function writeUsers(users: StoredUser[]): void {
  writeJson(USERS_KEY, users);
}

function readSessionUserId(): string | null {
  const session = readJson<StoredSession | null>(SESSION_KEY, null);

  return session !== null && typeof session.userId === 'string' ? session.userId : null;
}

function persistSession(userId: string): void {
  writeJson(SESSION_KEY, { userId } satisfies StoredSession);
}

export function createLocalAuthService(): AuthService {
  return {
    async getSession(): Promise<Session | null> {
      const userId = readSessionUserId();

      if (userId === null) {
        return null;
      }

      const user = readUsers().find((candidate) => candidate.id === userId);

      if (!user) {
        removeKey(SESSION_KEY);
        return null;
      }

      return { user: toUser(user) };
    },

    async register(input: RegisterInput): Promise<Session> {
      const email = normalizeEmail(input.email);
      const username = normalizeUsername(input.username);
      const passwordError = validatePassword(input.password);

      if (passwordError !== null) {
        throw new AuthError('WEAK_PASSWORD', passwordError);
      }

      const users = readUsers();

      if (users.some((candidate) => candidate.email === email)) {
        throw new AuthError('EMAIL_TAKEN', 'Ya existe una cuenta con ese email.');
      }

      if (users.some((candidate) => candidate.username.toLowerCase() === username.toLowerCase())) {
        throw new AuthError('USERNAME_TAKEN', 'Ese nombre de usuario ya está en uso.');
      }

      const user: User = {
        id: createId('user'),
        email,
        username,
        createdAt: new Date().toISOString(),
      };

      const record: StoredUser = {
        ...user,
        passwordHash: hashPassword(input.password, user.id),
      };

      writeUsers([...users, record]);
      persistSession(user.id);

      return { user };
    },

    async login(input: UserCredentials): Promise<Session> {
      const email = normalizeEmail(input.email);
      const user = readUsers().find((candidate) => candidate.email === email);

      if (!user || hashPassword(input.password, user.id) !== user.passwordHash) {
        throw new AuthError('INVALID_CREDENTIALS', 'Email o contraseña incorrectos.');
      }

      persistSession(user.id);

      return { user: toUser(user) };
    },

    async logout(): Promise<void> {
      removeKey(SESSION_KEY);
    },
  };
}
