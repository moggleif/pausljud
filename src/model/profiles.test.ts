import { describe, expect, it } from 'vitest';
import { parseAppData, SCHEMA_VERSION } from './model';
import { addProfile, copyProfile, removeProfile, renameProfile, selectProfile } from './profiles';
import { EMPTY_SOUND } from './sides';
import type { AppData, Button } from './types';

const BUTTON: Button = {
  id: 'goal',
  name: '',
  builtIn: 'goal',
  color: '#2f5fb3',
  icon: '⚽',
  group: 'team',
  hotkey: 'm',
  intro: null,
  clips: [],
  pick: 'first',
  autoContinue: false,
  away: EMPTY_SOUND,
};

function start(): AppData {
  const data = parseAppData({ schemaVersion: SCHEMA_VERSION });
  return {
    ...data,
    profiles: [{ ...data.profiles[0]!, name: 'Bandy', homeTeam: 'Hemma', buttons: [BUTTON] }],
  };
}

const ids = (data: AppData) => data.profiles.map((p) => p.id);

describe('#32 flera profiler', () => {
  it('#32 en ny profil skapas med standardknappar och blir vald', () => {
    const data = addProfile(start(), { id: 'p2', name: 'Innebandy' }, [BUTTON]);
    expect(ids(data)).toEqual(['profile', 'p2']);
    expect(data.activeProfileId).toBe('p2');
    const created = data.profiles[1]!;
    expect(created.name).toBe('Innebandy');
    expect(created.buttons).toEqual([BUTTON]);
    expect(created.tracks).toEqual([]);
    expect(created.homeTeam).toBe('');
    expect(created.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('#32 en profil byter namn', () => {
    const data = renameProfile(start(), 'profile', '  Basket  ');
    expect(data.profiles[0]!.name).toBe('Basket');
  });

  it('#32 ett för långt namn kortas', () => {
    const data = renameProfile(start(), 'profile', 'x'.repeat(100));
    expect(data.profiles[0]!.name).toHaveLength(60);
  });

  it('#32 en profil kopieras med knappar, låtar och lag och blir vald', () => {
    const data = copyProfile(start(), 'profile', { id: 'kopia', name: 'Bandy (kopia)' });
    expect(ids(data)).toEqual(['profile', 'kopia']);
    expect(data.activeProfileId).toBe('kopia');
    const copy = data.profiles[1]!;
    expect(copy.name).toBe('Bandy (kopia)');
    expect(copy.buttons).toEqual([BUTTON]);
    expect(copy.homeTeam).toBe('Hemma');
    expect(copy.buttons).not.toBe(data.profiles[0]!.buttons);
  });

  it('#32 en profil tas bort', () => {
    const two = addProfile(start(), { id: 'p2', name: 'Två' }, []);
    const data = removeProfile(two, 'profile');
    expect(ids(data)).toEqual(['p2']);
    expect(data.activeProfileId).toBe('p2');
  });

  it('#32 tas den valda profilen bort väljs den första som finns kvar', () => {
    const three = addProfile(
      addProfile(start(), { id: 'p2', name: 'Två' }, []),
      { id: 'p3', name: 'Tre' },
      [],
    );
    const data = removeProfile(three, 'p3');
    expect(data.activeProfileId).toBe('profile');
  });

  it('#32 den sista profilen kan inte tas bort', () => {
    const data = removeProfile(start(), 'profile');
    expect(ids(data)).toEqual(['profile']);
  });

  it('#32 byte av aktiv profil sparas', () => {
    const two = addProfile(start(), { id: 'p2', name: 'Två' }, []);
    const data = selectProfile(two, 'profile');
    expect(data.activeProfileId).toBe('profile');
    expect(parseAppData(JSON.parse(JSON.stringify(data))).activeProfileId).toBe('profile');
  });

  it('#32 en profil som inte finns kan inte väljas', () => {
    expect(selectProfile(start(), 'saknas').activeProfileId).toBe('profile');
  });
});
