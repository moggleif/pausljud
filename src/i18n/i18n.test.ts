import { describe, expect, it } from 'vitest';
import { memoryStore } from '../test/memoryStore';
import { en } from './en';
import { createI18n, LANG_STORAGE_KEY } from './index';
import { sv } from './sv';

const setup = (saved?: string) => {
  const store = memoryStore(saved ? { [LANG_STORAGE_KEY]: saved } : {});
  const root = { lang: '' };
  return { store, root, i18n: createI18n({ store, root }) };
};

describe('#5 svenska och engelska', () => {
  it('#5 varje nyckel finns på båda språken', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(sv).sort());
  });

  it('#5 inga texter är tomma', () => {
    for (const text of [...Object.values(sv), ...Object.values(en)])
      expect(text.trim()).not.toBe('');
  });

  it('#5 standardspråket är svenska när inget är sparat', () => {
    const { i18n, root } = setup();
    expect(i18n.lang.value).toBe('sv');
    expect(i18n.t('app.title')).toBe(sv['app.title']);
    expect(root.lang).toBe('sv');
  });

  it('#5 valt språk sparas och läses in igen', () => {
    const { i18n, store } = setup();
    i18n.setLang('en');
    expect(store.get(LANG_STORAGE_KEY)).toBe('en');
    expect(createI18n({ store, root: { lang: '' } }).lang.value).toBe('en');
  });

  it('#5 ett okänt sparat språk ger svenska', () => {
    expect(setup('de').i18n.lang.value).toBe('sv');
  });

  it('#5 parametrar ersätts i texter', () => {
    const { i18n } = setup();
    expect(i18n.t('spotify.loggedInAs', { name: 'Anna' })).toBe(
      sv['spotify.loggedInAs'].replace('{name}', 'Anna'),
    );
  });

  it('#5 parametrar som saknas lämnas synliga', () => {
    expect(setup().i18n.t('spotify.loggedInAs')).toContain('{name}');
  });

  it('#5 <html lang> uppdateras vid språkbyte', () => {
    const { i18n, root } = setup();
    i18n.setLang('en');
    expect(root.lang).toBe('en');
    expect(i18n.t('app.title')).toBe(en['app.title']);
  });
});

describe('#350 texterna pekar på pennan, inte på Knappar', () => {
  it('#350 inga texter skickar användaren till vyn Knappar', () => {
    for (const key of [
      'spotify.localAlternative',
      'guide.reading.menu',
      'match.noSound',
    ] as const) {
      expect(sv[key]).not.toMatch(/Knappar/);
      expect(en[key]).not.toMatch(/Buttons/);
    }
  });
});
