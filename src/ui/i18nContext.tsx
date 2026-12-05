import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { I18n } from '../i18n';

export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error('I18nContext saknas runt komponenten');
  return i18n;
}
