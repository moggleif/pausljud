import { describe, expect, it } from 'vitest';
import { showBrowserAdvice } from './browserAdvice';

const web = { kind: 'web' } as const;
const connect = { kind: 'connect', deviceId: 'tel' } as const;

describe('#175 webbläsarkontrollen visas när den är relevant', () => {
  it('#175 när webbläsaren inte kan spela och den är vald visas råden', () => {
    expect(showBrowserAdvice({ loggedIn: true, target: web, drm: 'missing' })).toBe(true);
    expect(showBrowserAdvice({ loggedIn: true, target: web, drm: 'unknown' })).toBe(true);
  });

  it('#175 med en Spotify Connect-enhet vald är kontrollen fälld', () => {
    expect(showBrowserAdvice({ loggedIn: true, target: connect, drm: 'missing' })).toBe(false);
  });

  it('#175 när webbläsaren kan spela är kontrollen fälld', () => {
    expect(showBrowserAdvice({ loggedIn: true, target: web, drm: 'supported' })).toBe(false);
    expect(showBrowserAdvice({ loggedIn: false, target: web, drm: 'supported' })).toBe(false);
  });

  it('#175 innan inloggning visas råden om webbläsaren inte kan spela', () => {
    expect(showBrowserAdvice({ loggedIn: false, target: web, drm: 'missing' })).toBe(true);
  });

  it('#175 medan kontrollen pågår är den öppen', () => {
    expect(showBrowserAdvice({ loggedIn: false, target: web, drm: null })).toBe(true);
  });
});
