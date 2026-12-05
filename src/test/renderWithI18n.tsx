import { render } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { createI18n, type Lang } from '../i18n';
import { I18nContext } from '../ui/i18nContext';
import { memoryStore } from './memoryStore';

/** Renderar en komponent med texterna på valt språk, svenska som standard. */
export function renderWithI18n(ui: ComponentChild, lang: Lang = 'sv') {
  const i18n = createI18n({ store: memoryStore(), root: { lang: '' } });
  i18n.setLang(lang);
  return render(<I18nContext.Provider value={i18n}>{ui}</I18nContext.Provider>);
}
