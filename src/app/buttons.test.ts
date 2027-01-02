import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND } from '../model/sides';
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
    // Inmarsch ramar in matchens knappar sedan #214, och Inför match och Efter match sedan #367.
    expect(data.profiles[0]?.buttons.map((b) => b.builtIn)).toEqual([
      'beforeMatch',
      'goal',
      'corner',
      'penalty',
      'win',
      // Timeout står på första raden under lagen sedan #372.
      'timeout',
      'warmup',
      'break',
      'draw',
      'afterMatch',
    ]);
    expect(data.profiles[0]?.buttons.every((b) => b.name === '')).toBe(true);
    expect(data.profiles[0]?.buttons.map((b) => b.group)).toEqual([
      'general',
      'team',
      'team',
      'team',
      'team',
      'general',
      'general',
      'general',
      'general',
      'general',
    ]);
    const goal = data.profiles[0]?.buttons.find((b) => b.builtIn === 'goal');
    expect([goal?.hotkey, goal?.away.hotkey]).toEqual(['m', 'b']);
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

  it('#22 #169 #329 en ny knapp är en lagknapp, har inga låtar och spelar i tur och ordning', async () => {
    const s = await setup();
    const id = s.control.add();
    expect(s.control.buttons.value[0]?.away).toEqual(EMPTY_SOUND);
    expect(s.control.buttons.value[0]).toMatchObject({
      id,
      group: 'team',
      clips: [],
      intro: null,
      pick: 'sequence',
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
      group: 'team',
      hotkey: 'm',
      intro: { trackUri: TUTA.uri, startMs: 0, endMs: 2_000 },
      clips: [{ trackUri: SONG.uri, startMs: 30_000, endMs: 60_000 }],
      pick: 'random',
      autoContinue: true,
    });
    first.control.changeSound(id, 'away', {
      hotkey: 'b',
      clips: [{ trackUri: TUTA.uri, startMs: 0, endMs: null }],
    });
    const saved = first.control.buttons.value[0];
    expect(saved?.away).toMatchObject({ hotkey: 'b', pick: 'sequence' });
    await first.store.flush();
    const again = await setup(first.factory);
    expect(again.control.buttons.value[0]).toEqual(saved);
    expect(again.control.tracks.value.map((t) => t.uri)).toEqual([SONG.uri, TUTA.uri]);
  });

  it('#169 bortasidans ljud ändras utan att hemmasidan ändras', async () => {
    const s = await setup();
    const id = s.control.add({ hotkey: 'm' });
    s.control.changeSound(id, 'away', { pick: 'random', autoContinue: true });
    s.control.changeSound(id, 'home', { hotkey: 'n' });
    s.control.addTracks(id, [SONG], 'away');
    const [b] = s.control.buttons.value;
    expect(b).toMatchObject({ hotkey: 'n', pick: 'sequence', autoContinue: false, clips: [] });
    expect(b?.away).toMatchObject({ hotkey: null, pick: 'random', autoContinue: true });
    expect(b?.away.clips.map((c) => c.trackUri)).toEqual([SONG.uri]);
    expect(s.control.tracks.value.map((t) => t.uri)).toEqual([SONG.uri]);
  });

  it('#169 lagnamnen finns för redigeraren', async () => {
    const s = await setup();
    expect(s.control.teams.value).toEqual({ home: '', away: '' });
  });

  it('#22 en låt läggs bara till en gång i biblioteket', async () => {
    const s = await setup();
    s.control.addTrack(SONG);
    s.control.addTrack({ ...SONG, name: 'Samma' });
    expect(s.control.tracks.value).toHaveLength(1);
  });
});
