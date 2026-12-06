import { describe, expect, it } from 'vitest';
import { parseClipForm } from './clipForm';

const LINK = 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT';

describe('#10 testpanelens fält', () => {
  it('#10 länk, start och längd blir ett klipp', () => {
    expect(parseClipForm({ link: LINK, start: '1:05', length: '12,5' })).toEqual({
      ok: true,
      trackId: '4cOdK2wGLETKBW3PvgPWqT',
      startMs: 65_000,
      lengthMs: 12_500,
    });
  });

  it('#10 tom start och längd betyder från början och tills STOPP', () => {
    expect(parseClipForm({ link: LINK, start: '', length: '' })).toEqual({
      ok: true,
      trackId: '4cOdK2wGLETKBW3PvgPWqT',
      startMs: 0,
      lengthMs: 0,
    });
  });

  it('#10 ogiltig länk ger fel', () => {
    expect(parseClipForm({ link: 'hej', start: '0', length: '10' })).toEqual({
      ok: false,
      error: 'panel.error.link',
    });
  });

  it('#10 ogiltig start ger fel', () => {
    expect(parseClipForm({ link: LINK, start: '1:99', length: '10' })).toEqual({
      ok: false,
      error: 'panel.error.start',
    });
  });

  it.each(['-1', 'abc', '601'])('#10 längden "%s" ger fel', (length) => {
    expect(parseClipForm({ link: LINK, start: '0', length })).toEqual({
      ok: false,
      error: 'panel.error.length',
    });
  });
});
