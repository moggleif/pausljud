export const COARSE_POINTER = '(pointer: coarse)';
export const NO_HOVER = '(hover: none)';

/** Svarar på en mediefråga, som `matchMedia(query).matches`. */
export type MediaQuery = (query: string) => boolean;

/**
 * Tangenttipset hjälper bara den som har ett tangentbord. Grov pekare utan hovring
 * är en pekskärm utan mus, och där döljs det (#79).
 */
export function hasKeyboardHint(matches: MediaQuery | undefined): boolean {
  if (!matches) return true;
  return !(matches(COARSE_POINTER) && matches(NO_HOVER));
}
