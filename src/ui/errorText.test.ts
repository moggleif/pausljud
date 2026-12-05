import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { sv } from '../i18n/sv';
import { ERROR_CODES } from '../spotify/errors';
import { errorMessageKey } from './errorText';

describe('#99 texter för felkoder', () => {
  it('#99 varje felkod har en egen text på svenska och engelska', () => {
    const keys = ERROR_CODES.map(errorMessageKey);
    expect(new Set(keys).size).toBe(ERROR_CODES.length);
    for (const key of keys) {
      expect(sv[key]).toBeTruthy();
      expect(en[key]).toBeTruthy();
    }
  });

  it('#99 texten för en kod hämtas från nyckeln error.<kod>', () => {
    expect(errorMessageKey('premium')).toBe('error.premium');
  });
});
