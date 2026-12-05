import { describe, expect, it } from 'vitest';
import { COARSE_POINTER, hasKeyboardHint, NO_HOVER } from './pointer';

const media =
  (...matching: string[]) =>
  (query: string) =>
    matching.includes(query);

describe('#79 tangenttips bara med tangentbord', () => {
  it('#79 med fin pekare visas tipset', () => {
    expect(hasKeyboardHint(media())).toBe(true);
  });

  it('#79 med grov pekare utan hovring visas inte tipset', () => {
    expect(hasKeyboardHint(media(COARSE_POINTER, NO_HOVER))).toBe(false);
  });

  it('#79 grov pekare som kan hovra, till exempel pekdator med mus, visar tipset', () => {
    expect(hasKeyboardHint(media(COARSE_POINTER))).toBe(true);
  });

  it('#79 utan matchMedia visas tipset', () => {
    expect(hasKeyboardHint(undefined)).toBe(true);
  });
});
