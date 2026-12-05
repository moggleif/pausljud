import { signal, type Signal } from '@preact/signals';
import type { KeyValueStore } from '../platform/store';
import { en } from './en';
import { sv, type MessageKey } from './sv';

export type { MessageKey } from './sv';
export type Lang = 'sv' | 'en';
export type Params = Record<string, string | number>;

export const LANG_STORAGE_KEY = 'pausljud.lang';
const DEFAULT_LANG: Lang = 'sv';
const DICTIONARIES: Record<Lang, Record<MessageKey, string>> = { sv, en };
const PLACEHOLDER = /\{(\w+)\}/g;

export interface I18n {
  lang: Signal<Lang>;
  t: (key: MessageKey, params?: Params) => string;
  setLang(lang: Lang): void;
}

const isLang = (value: string | null): value is Lang => value === 'sv' || value === 'en';

/** `root` är `document.documentElement` i appen, så att `<html lang>` följer valt språk. */
export function createI18n({
  store,
  root,
}: {
  store: KeyValueStore;
  root: { lang: string };
}): I18n {
  const saved = store.get(LANG_STORAGE_KEY);
  const lang = signal<Lang>(isLang(saved) ? saved : DEFAULT_LANG);
  root.lang = lang.value;

  const t = (key: MessageKey, params: Params = {}) =>
    DICTIONARIES[lang.value][key].replace(PLACEHOLDER, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );

  const setLang = (next: Lang) => {
    lang.value = next;
    store.set(LANG_STORAGE_KEY, next);
    root.lang = next;
  };

  return { lang, t, setLang };
}
