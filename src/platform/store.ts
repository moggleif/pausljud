/** Enkel nyckel–värde-lagring. I appen är det localStorage, i tester ett minne. */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}
