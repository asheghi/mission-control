export interface StorageStub {
  readonly map: Map<string, string>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Install an in-memory `localStorage`/`sessionStorage` (the client reads both). */
export function installStorageStub(): StorageStub {
  const map = new Map<string, string>();
  const stub: StorageStub = {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
  Object.assign(globalThis, { localStorage: stub, sessionStorage: stub });
  return stub;
}
