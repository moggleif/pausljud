import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../storage/appStore';
import { openIndexedDb } from '../storage/documents';
import { connectVolume, createSettingsControl } from './settings';

async function setup(factory = new IDBFactory()) {
  const store = createAppStore({ open: () => openIndexedDb(factory) });
  await store.load();
  return { factory, store, control: createSettingsControl(store) };
}

describe('#81 inställningar', () => {
  it('#81 volym och uttoningstid sparas och läses in igen', async () => {
    const first = await setup();
    first.control.setVolume(40);
    expect(first.control.setFadeSeconds('1,5')).toBe(true);
    await first.store.flush();
    const again = await setup(first.factory);
    expect(again.control.settings.value).toEqual({ volume: 40, fadeMs: 1_500 });
  });

  it.each(['abc', '-1', '10.5', '', '1,2,3'])(
    '#81 ogiltig uttoningstid "%s" avvisas',
    async (text) => {
      const s = await setup();
      const before = s.control.settings.value.fadeMs;
      expect(s.control.setFadeSeconds(text)).toBe(false);
      expect(s.control.settings.value.fadeMs).toBe(before);
    },
  );

  it('#81 uttoningstid mellan 0 och 10 sekunder godtas', async () => {
    const s = await setup();
    expect(s.control.setFadeSeconds('0')).toBe(true);
    expect(s.control.settings.value.fadeMs).toBe(0);
    expect(s.control.setFadeSeconds(' 10 ')).toBe(true);
    expect(s.control.settings.value.fadeMs).toBe(10_000);
  });

  it('#81 volymen hålls mellan 0 och 100', async () => {
    const s = await setup();
    s.control.setVolume(140);
    expect(s.control.settings.value.volume).toBe(100);
    s.control.setVolume(-3);
    expect(s.control.settings.value.volume).toBe(0);
  });

  it('#81 volymen används av uppspelningen', async () => {
    const s = await setup();
    const engine = { setVolume: vi.fn() };
    connectVolume(engine, () => s.control.settings.value.volume);
    s.control.setVolume(40);
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.4);
  });

  it('#81 lagnamn sparas i den valda profilen', async () => {
    const first = await setup();
    first.control.setTeam('home', 'Vikingarna');
    first.control.setTeam('away', 'Örnarna');
    await first.store.flush();
    const again = await setup(first.factory);
    expect(again.control.profile.value).toMatchObject({
      homeTeam: 'Vikingarna',
      awayTeam: 'Örnarna',
    });
  });
});
