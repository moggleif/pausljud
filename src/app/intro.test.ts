import { describe, expect, it, vi } from 'vitest';
import { signal } from '@preact/signals';
import { memoryStore } from '../test/memoryStore';
import { createIntro } from './intro';

describe('#239 intro vid första besöket', () => {
  it('#239 introt visas vid första besöket', () => {
    expect(createIntro(memoryStore(), { firstVisit: true }).open.value).toBe(true);
  });

  it('#239 introt visas inte för den som redan använt appen', () => {
    expect(createIntro(memoryStore(), { firstVisit: false }).open.value).toBe(false);
  });

  it('#239 efter Titta runt först visas introt aldrig igen', () => {
    const store = memoryStore();
    const intro = createIntro(store, { firstVisit: true });
    intro.later();
    expect(intro.open.value).toBe(false);
    expect(createIntro(store, { firstVisit: true }).open.value).toBe(false);
  });

  it('#239 efter Kom igång visas introt aldrig igen, och guiden startar', () => {
    const store = memoryStore();
    const onStart = vi.fn();
    const intro = createIntro(store, { firstVisit: true, onStart });
    intro.start();
    expect(intro.open.value).toBe(false);
    expect(onStart).toHaveBeenCalledOnce();
    expect(createIntro(store, { firstVisit: true }).open.value).toBe(false);
  });
});

describe('#247 inget intro när något redan är sparat', () => {
  it('#247 introt väntar tills sparad data har lästs in', () => {
    const saved = signal<boolean | null>(null);
    const intro = createIntro(memoryStore(), { firstVisit: true, saved });
    expect(intro.open.value).toBe(false);
    saved.value = false;
    expect(intro.open.value).toBe(true);
  });

  it('#247 när något redan är sparat visas inget intro', () => {
    const saved = signal<boolean | null>(null);
    const intro = createIntro(memoryStore(), { firstVisit: true, saved });
    saved.value = true;
    expect(intro.open.value).toBe(false);
  });

  it('#247 efter Titta runt först stängs introt även med inläst data', () => {
    const store = memoryStore();
    const intro = createIntro(store, { firstVisit: true, saved: signal(false) });
    intro.later();
    expect(intro.open.value).toBe(false);
  });
});

describe('#249 inget intro när en delad länk öppnas', () => {
  it('#249 introt öppnas inte när en länk finns i adressen', () => {
    const intro = createIntro(memoryStore(), {
      firstVisit: true,
      saved: signal(false),
      incoming: true,
    });
    expect(intro.open.value).toBe(false);
  });
});
