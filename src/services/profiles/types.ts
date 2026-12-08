import type { Profile } from '../../types';

export interface CreateProfileInput {
  name: string;
}

export type ProfileErrorCode = 'INVALID_INPUT' | 'DUPLICATE' | 'NOT_FOUND';

export class ProfileError extends Error {
  readonly code: ProfileErrorCode;

  constructor(code: ProfileErrorCode, message: string) {
    super(message);
    this.name = 'ProfileError';
    this.code = code;
  }
}

export interface ProfileService {
  listProfiles(): Promise<Profile[]>;
  /** Crea el perfil y lo deja activo. */
  createProfile(input: CreateProfileInput): Promise<Profile>;
  renameProfile(profileId: string, name: string): Promise<Profile>;
  /** Borra el perfil y sus datos; si era el activo, pasa al primero que quede. */
  deleteProfile(profileId: string): Promise<void>;
  getActiveProfile(): Promise<Profile | null>;
  setActiveProfile(profileId: string): Promise<Profile>;
}
