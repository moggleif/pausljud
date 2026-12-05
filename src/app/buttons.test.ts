import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { Button, Track } from '../model/types';
import { createAppStore } from '../storage/appStore';
import { openIndexedDb } from '../storage/documents';
import { createButtonsControl, withDefaultButtons } from './buttons';

const SONG: Track = {
  uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
  name: 'Låt',
  artists: 'Artist',
  durationMs: 200_000,
  image: '',
};
const TUTA: Track = { ...SONG, uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7P', name: 'Tuta' };

async function setup(factory = new IDBFactory()) {
  const store = createAppStore({ open: () => openIndexedDb(factory) });
  await store.load();
  let next = 0;
  const control = createButtonsControl(store, () => `ny${++next}`);
  return { factory, store, control };
}

const ids = (buttons: Button[]) => buttons.map((b) => b.id);

describe('#22 standardknappar', () => {
  it('#22 första gången finns standardknapparna', async () => {
    const s = await setup();
    expect(s.store.fresh.value).toBe(true);
    const data = withDefaultButtons(s.store.data.value);
    expect(data.profiles[0]?.buttons.map((b) => b.builtIn)).toEqual([
      'goal',
      'corner',
      'penalty',
      'timeout',
      'break',
      'win',
      'opponentGoal',
    ]);
    expect(data.profiles[0]?.buttons.every((b) => b.name === '')).toBe(true);
    expect(new Set(data.profiles[0]?.buttons.map((b) => b.group))).toEqual(
      new Set(['home', 'general', 'away']),
    );
  });

  it('#22 nästa gång läggs standardknapparna inte till igen', async () => {
    const first = await setup();
    first.store.update(withDefaultButtons);
    first.control.remove('goal');
    await first.store.flush();
    const again = await setup(first.factory);
    expect(again.store.fresh.value).toBe(false);
    expect(ids(again.control.buttons.value)).not.toContain('goal');
  });
});

describe('#22 knappredigeraren', () => {
  it('#22 skapa, ändra, sortera och ta bort knappar', async () => {
    const s = await setup();
    const a = s.control.add();
    const b = s.control.add();
    expect(ids(s.control.buttons.value)).toEqual([a, b]);
    s.control.change(a, { name: 'Uppvärmning' });
    expect(s.control.buttons.value[0]?.name).toBe('Uppvärmning');
    s.control.move(b, -1);
    expect(ids(s.control.buttons.value)).toEqual([b, a]);
    s.control.move(b, -1);
    expect(ids(s.control.buttons.value)).toEqual([b, a]);
    s.control.move(b, 1);
    expect(ids(s.control.buttons.value)).toEqual([a, b]);
    s.control.remove(a);
    expect(ids(s.control.buttons.value)).toEqual([b]);
  });

  it('#22 en ny knapp hamnar i Allmänt och har inga låtar', async () => {
    const s = await setup();
    const id = s.control.add();
    expect(s.control.buttons.value[0]).toMatchObject({
      id,
      group: 'general',
      clips: [],
      intro: null,
      pick: 'first',
      autoContinue: false,
    });
  });

  it('#22 namn, färg, ikon, grupp, snabbtangent, intro, låtar, låtval och auto-fortsättning sparas', async () => {
    const first = await setup();
    const id = first.control.add();
    first.control.addTrack(SONG);
    first.control.addTrack(TUTA);
    first.control.change(id, {
      name: 'Mål',
      color: '#8a2be2',
      icon: '⚽',
      group: 'home',
      hotkey: 'm',
      intro: { trackUri: TUTA.uri, startMs: 0, endMs: 2_000 },
      clips: [{ trackUri: SONG.uri, startMs: 30_000, endMs: 60_000 }],
      pick: 'random',
      autoContinue: true,
    });
    const saved = first.control.buttons.value[0];
    await first.store.flush();
    const again = await setup(first.factory);
    expect(again.control.buttons.value[0]).toEqual(saved);
    expect(again.control.tracks.value.map((t) => t.uri)).toEqual([SONG.uri, TUTA.uri]);
  });

  it('#22 en låt läggs bara till en gång i biblioteket', async () => {
    const s = await setup();
    s.control.addTrack(SONG);
    s.control.addTrack({ ...SONG, name: 'Samma' });
    expect(s.control.tracks.value).toHaveLength(1);
  });
});
