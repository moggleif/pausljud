import { describe, expect, it } from 'vitest';
import { memoryStore } from '../test/memoryStore';
import { createGuide, guideSteps } from './guide';

describe('#241 guiden steg för steg', () => {
  it('#241 guiden har stegen i ordning, med Spotify eller egna ljudfiler som tredje steg', () => {
    expect(guideSteps('spotify')).toEqual([
      'language',
      'source',
      'spotify',
      'sport',
      'teams',
      'sound',
      'reading',
      'start',
    ]);
    expect(guideSteps('local')[2]).toBe('local');
    expect(guideSteps('local')).toHaveLength(8);
  });

  it('#241 Nästa och Tillbaka går ett steg, och Tillbaka behåller valen', () => {
    const guide = createGuide(memoryStore());
    guide.open();
    expect(guide.step.value).toBe('language');
    expect(guide.index.value).toBe(0);
    expect(guide.total.value).toBe(8);
    guide.next();
    guide.setSource('local');
    guide.next();
    expect(guide.step.value).toBe('local');
    guide.back();
    expect(guide.step.value).toBe('source');
    expect(guide.source.value).toBe('local');
    guide.back();
    guide.back();
    expect(guide.index.value).toBe(0);
  });

  it('#241 efter Spotify-inloggningen fortsätter guiden på samma steg', () => {
    const store = memoryStore();
    const guide = createGuide(store);
    guide.open();
    guide.next();
    guide.next();
    expect(guide.step.value).toBe('spotify');
    const back = createGuide(store);
    expect(back.isOpen.value).toBe(true);
    expect(back.step.value).toBe('spotify');
  });

  it('#241 ✕ stänger guiden, och den öppnas inte av sig själv igen', () => {
    const store = memoryStore();
    const guide = createGuide(store);
    guide.open();
    guide.next();
    guide.close();
    expect(guide.isOpen.value).toBe(false);
    expect(createGuide(store).isOpen.value).toBe(false);
    expect(guide.done.value).toBe(false);
  });

  it('#241 sista steget stänger guiden och sparar att den gåtts igenom', () => {
    const store = memoryStore();
    const guide = createGuide(store);
    guide.open();
    guide.finish();
    expect(guide.isOpen.value).toBe(false);
    expect(createGuide(store).done.value).toBe(true);
  });

  it('#241 öppnas guiden igen börjar den från första steget', () => {
    const guide = createGuide(memoryStore());
    guide.open();
    guide.next();
    guide.close();
    guide.open();
    expect(guide.index.value).toBe(0);
  });
});
