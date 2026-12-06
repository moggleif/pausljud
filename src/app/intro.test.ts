import { describe, expect, it, vi } from 'vitest';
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
