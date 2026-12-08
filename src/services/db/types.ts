/** Persistencia del archivo SQLite. Web usa IndexedDB; Electron usará un archivo vía IPC. */
export interface DatabaseStorage {
  load(): Promise<Uint8Array | null>;
  save(data: Uint8Array): Promise<void>;
}
